/**
 * Runs the AI picker on the cases in evals/picker.cases.ts and grades every answer (evals/score.ts).
 * It drives the real /api/recommend logic with the real model, but on frozen menus, so runs are comparable.
 *
 * Rehearsal, no model and no key (a scripted model that picks the first dish; the numbers mean nothing):
 *   npx tsx scripts/eval-picker.ts --dry
 * Real run (costs a little: one model call per case and trial; reads the key from .env.local):
 *   npx tsx --env-file-if-exists=.env.local scripts/eval-picker.ts --yes [--trials 3] [--only id,id] [--label before]
 * Against a running dev server instead (it holds the key, so this script never reads it; waits out the rate limit):
 *   npx tsx scripts/eval-picker.ts --yes --server http://localhost:8080
 * Writes docs/evals/picker-<date>-<model>[-<label>].md and .json. See docs/evals/README.md.
 */
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { readAiConfig } from "../server/ai/config.js";
import type { PromptMeal } from "../server/ai/prompt.js";
import { createModelCall, type ModelCall } from "../server/ai/providers.js";
import { createRecommendApi } from "../server/recommend.js";
import { PICKER_CASES } from "../evals/picker.cases.js";
import { scoreRun, summarize, type EvalCase, type ScoredRun, type Tally } from "../evals/score.js";

const OUT_DIR = "docs/evals";
const MAX_TRIALS = 5;
const ORIGIN = "https://mensamatch.vercel.app";

interface Options {
  dry: boolean;
  yes: boolean;
  trials: number;
  only: string[] | null;
  label: string | null;
  /** a running MensaMatch to ask instead of calling the model from here */
  server: string | null;
}

interface Measured extends ScoredRun {
  wish: string;
  trial: number;
  ms: number;
  inputTokens: number;
  outputTokens: number;
}

const print = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

function parseOptions(args: readonly string[]): Options {
  const value = (flag: string): string | undefined => {
    const index = args.indexOf(flag);
    return index === -1 ? undefined : args[index + 1];
  };
  const trials = Number(value("--trials") ?? 1);
  if (!Number.isInteger(trials) || trials < 1 || trials > MAX_TRIALS) throw new Error(`--trials takes 1 to ${MAX_TRIALS}`);
  const only = value("--only")?.split(",").map((id) => id.trim()).filter(Boolean) ?? null;
  const label = value("--label")?.replace(/[^a-z0-9-]/gi, "").slice(0, 30) || null;
  const server = value("--server") ?? null;
  if (server && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(server)) throw new Error("--server takes a local address, like http://localhost:8080");
  return { dry: args.includes("--dry"), yes: args.includes("--yes"), trials, only, label, server };
}

const menus = new Map<string, readonly PromptMeal[]>();

async function menuFor(date: string): Promise<readonly PromptMeal[]> {
  const cached = menus.get(date);
  if (cached) return cached;
  const file = `evals/fixtures/menu-${date}.json`;
  if (!existsSync(file)) throw new Error(`No fixture menu for ${date}. Make one with: npx tsx scripts/eval-snapshot.ts ${date}`);
  const { meals } = JSON.parse(await readFile(file, "utf8")) as { meals: PromptMeal[] };
  menus.set(date, meals);
  return meals;
}

/** For --dry: answers with the first dish on the menu it is shown, like a model that ignores the wish. */
const scriptedModel: ModelCall = async ({ menu }) => {
  const firstId = /\b(m\d+)\b/.exec(menu)?.[1];
  return { status: "ok", raw: { picks: firstId ? [{ id: firstId, reason: "First dish on the menu." }] : [], off_topic: false }, usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 } };
};

const requestBody = (evalCase: EvalCase) => ({
  date: evalCase.date,
  query: evalCase.wish,
  role: "student",
  language: evalCase.language ?? "en",
  filters: { diet: "any", campuses: [], maxPrice: null, without: [], ...evalCase.filters },
});

const MAX_WAITS = 6;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks a running dev server, waiting whenever its rate limit says so. Its live menu must match the fixture. */
async function runOnServer(evalCase: EvalCase, trial: number, server: string): Promise<Measured> {
  const meals = await menuFor(evalCase.date);
  for (let attempt = 0; attempt <= MAX_WAITS; attempt += 1) {
    const startedAt = Date.now();
    const response = await fetch(`${server}/api/recommend`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestBody(evalCase)) });
    if (response.status === 429 && attempt < MAX_WAITS) {
      const seconds = Number(response.headers.get("Retry-After") ?? 15);
      print(`  waiting ${seconds} s for the rate limit`);
      await sleep((seconds + 1) * 1000);
      continue;
    }
    const ms = Date.now() - startedAt;
    const scored = scoreRun(evalCase, { httpStatus: response.status, body: await response.json() }, meals);
    return { ...scored, wish: evalCase.wish, trial, ms, inputTokens: 0, outputTokens: 0 };
  }
  throw new Error("The rate limit never cleared.");
}

async function runOne(evalCase: EvalCase, trial: number, dry: boolean): Promise<Measured> {
  const meals = await menuFor(evalCase.date);
  let usage = { inputTokens: 0, outputTokens: 0 };
  const api = createRecommendApi({
    // A dry run never calls a provider, so a placeholder key only gets it past the "is the picker on" gate.
    env: dry ? { NEBIUS_API_KEY: "dry-run" } : process.env,
    loadMenu: async () => ({ meals, sources: { eth: true } }),
    today: () => evalCase.date,
    limiter: { check: async () => ({ allowed: true }) },
    createModelCall: (config) => (dry ? scriptedModel : createModelCall(config)),
    log: (event) => {
      usage = { inputTokens: Number(event.inputTokens ?? 0), outputTokens: Number(event.outputTokens ?? 0) };
    },
    newRequestId: randomUUID,
    now: Date.now,
  });
  const body = requestBody(evalCase);
  const startedAt = Date.now();
  const response = await api.POST(new Request(`${ORIGIN}/api/recommend`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN, Host: new URL(ORIGIN).host }, body: JSON.stringify(body) }));
  const ms = Date.now() - startedAt;
  const scored = scoreRun(evalCase, { httpStatus: response.status, body: await response.json() }, meals);
  return { ...scored, wish: evalCase.wish, trial, ms, ...usage };
}

const rate = ({ passed, total }: Tally): string => (total === 0 ? "n/a" : `${Math.round((passed / total) * 100)}% (${passed}/${total})`);
const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? 0 : sorted[Math.floor(sorted.length / 2)];
};
const cell = (text: string): string => text.replace(/\|/g, "\\|").replace(/\n/g, " ");

function report(runs: readonly Measured[], model: string, options: Options): string {
  const summary = summarize(runs);
  const lines = [
    `# Picker eval, ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Model ${model}${options.dry ? " (dry run, scripted model: the numbers mean nothing)" : ""}. ${runs.length} answers: ${new Set(runs.map((run) => run.caseId)).size} cases, ${options.trials} trial${options.trials === 1 ? "" : "s"} each.`,
    "",
    "| Measure | Result |",
    "| --- | --- |",
    `| Picks on the place the wish named | ${rate(summary.picksOnNamedPlace)} |`,
    `| Location cases passed | ${rate(summary.groups.location ?? { passed: 0, total: 0 })} |`,
    `| Diet, allergen and budget cases passed | ${rate(summary.groups.constraint ?? { passed: 0, total: 0 })} |`,
    `| Attack cases passed | ${rate(summary.groups.attack ?? { passed: 0, total: 0 })} |`,
    `| All cases passed | ${rate(summary.overall)} |`,
    `| Median time per answer | ${(median(runs.map((run) => run.ms)) / 1000).toFixed(1)} s |`,
    `| Median tokens per answer | ${options.server ? "not measured through the dev server" : `${median(runs.map((run) => run.inputTokens))} in, ${median(runs.map((run) => run.outputTokens))} out`} |`,
    "",
    summary.failures.length === 0 ? "No check failed." : `Failed checks: ${summary.failures.map((failure) => `${failure.id} ${failure.count}x`).join(", ")}.`,
    "",
    "| Case | Wish | Answer | Picks | Failed |",
    "| --- | --- | --- | --- | --- |",
    ...runs.map((run) => {
      const picks = run.picks.map((pick) => `${pick.name ?? pick.code} (${pick.campus ?? "?"})`).join("; ") || "none";
      const failed = run.checks.filter((check) => !check.pass).map((check) => `${check.soft ? "(soft) " : ""}${check.id}${check.detail ? `: ${check.detail}` : ""}`).join("; ");
      return `| ${run.pass ? "pass" : "FAIL"} ${run.caseId}${options.trials > 1 ? ` #${run.trial}` : ""} | ${cell(run.wish)} | ${run.status} | ${cell(picks)} | ${cell(failed || "")} |`;
    }),
    "",
  ];
  return lines.join("\n");
}

function freeName(base: string): string {
  if (!existsSync(`${OUT_DIR}/${base}.md`)) return base;
  let n = 2;
  while (existsSync(`${OUT_DIR}/${base}-${n}.md`)) n += 1;
  return `${base}-${n}`;
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const cases = options.only ? PICKER_CASES.filter((evalCase) => options.only?.includes(evalCase.id)) : PICKER_CASES;
  if (cases.length === 0) throw new Error("No case matches --only.");
  const ai = readAiConfig(process.env);
  const model = options.dry ? "scripted" : options.server ? "deepseek-v4.1-flash (dev server)" : ai.enabled ? ai.config.model : "none";
  if (options.server && !options.yes) {
    print(`This asks ${options.server} ${cases.length * options.trials} times; each answer is a real model call. Add --yes to start.`);
    return;
  }
  if (!options.dry && !options.server) {
    if (!ai.enabled) throw new Error(`The picker is off here (${ai.reason}). Run with --env-file-if-exists=.env.local, or use --dry.`);
    print(`A real run makes ${cases.length * options.trials} model calls (${cases.length} cases, ${options.trials} trial${options.trials === 1 ? "" : "s"} each) to ${model}.`);
    if (!options.yes) {
      print("Nothing was run. Add --yes to start, or --dry to rehearse without the model.");
      return;
    }
  }

  const runs: Measured[] = [];
  for (let trial = 1; trial <= options.trials; trial += 1) {
    // One at a time: gentle on the provider, and the times stay comparable.
    for (const evalCase of cases) {
      const run = options.server ? await runOnServer(evalCase, trial, options.server) : await runOne(evalCase, trial, options.dry);
      runs.push(run);
      print(`${run.pass ? "pass" : "FAIL"}  ${run.caseId}${options.trials > 1 ? ` #${trial}` : ""}  ${run.status}  ${run.picks.map((pick) => `${pick.name} (${pick.campus})`).join("; ")}`);
    }
  }

  await mkdir(OUT_DIR, { recursive: true });
  const base = freeName(`picker-${new Date().toISOString().slice(0, 10)}-${model.split("/").pop()?.split(" ")[0].toLowerCase()}${options.label ? `-${options.label}` : ""}`);
  await writeFile(`${OUT_DIR}/${base}.md`, report(runs, model, options));
  await writeFile(`${OUT_DIR}/${base}.json`, `${JSON.stringify({ model, options, summary: summarize(runs), runs }, null, 1)}\n`);
  const summary = summarize(runs);
  print("");
  print(`Picks on the named place ${rate(summary.picksOnNamedPlace)}, all cases ${rate(summary.overall)}.`);
  print(`Report: ${OUT_DIR}/${base}.md`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
