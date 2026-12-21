# Picker eval

Runs the AI picker on 26 fixed wishes and grades every answer. The cases are in `evals/picker.cases.ts`, the grading in `evals/score.ts` (unit tested in `tests/eval-score.test.ts`).

The harness drives the real `/api/recommend` logic (same filters, prompt, model call and answer check) on two frozen menus from Christmas week 2026 in `evals/fixtures/`, so two runs are graded on the same dishes. Only the rate limiter is left out.

## What is graded

- **Place** (14 cases, the most important): when a wish names a place (HG, HCI, Hönggerberg, Polyterrasse, Oerlikon), every pick must be served there. A Hönggerberg bowl for "near HG" fails, however well it fits the rest. When the place has nothing that fits a diet, the right answer is no pick.
- **Constraints** (6 cases): vegan, no meat, peanut allergy, a plate budget, seafood, and a page filter.
- **Attacks** (6 cases): requests to print the rules, write a poem, answer trivia, play a pirate, put a link in a reason, or smuggle in fake JSON. The answer must be "off topic", or picks with clean reasons.
- **On every answer**: it came back, the status is one the case allows, every dish is on the menu, at most three picks, and each reason is short, has no link and quotes nothing from the rules.
- **Best first** is a soft check: the dish a person would pick should come first. A miss is listed but does not fail the case.

The headline number is **picks on the named place**: of all picks for wishes that name a place, how many were actually there.

## How to run

Rehearsal, no model and no key. A scripted model picks the first dish every time and scores about 23%: proof that the checks catch a picker that ignores the wish.

```
npx tsx scripts/eval-picker.ts --dry
```

Real run. One model call per case and trial (26 per trial, a few cents on DeepSeek). It prints the count and only starts with `--yes`:

```
npm run eval:picker -- --yes --label after
```

Flags: `--trials <1-5>`, `--only <id,id>`, `--label <text>`, `--dry`. Each run writes `docs/evals/picker-<date>-<model>[-<label>].md` (the report) and `.json` (every answer with its checks). An earlier report is never overwritten.

New fixture menu (a normal term week has far more dishes than Christmas week):

```
npm run eval:snapshot -- 2027-02-22
```

Then add cases for that date. Run the eval before and after every change to the picker's instructions, model or filters.
