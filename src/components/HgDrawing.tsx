import { MainBuilding, Tree } from "./CampusSketch";
import { cn } from "@/lib/utils";

/**
 * The ETH main building behind the hero: the same line drawing that closes the page in the footer, framed by a tree
 * on each side, so the page opens and ends on one sketch. Thin lines in the text colour, set faint by the caller.
 */
export function HgDrawing({ className }: { className?: string }) {
  return (
    <svg viewBox="-24 -24 508 176" fill="none" stroke="currentColor" strokeWidth={0.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("pointer-events-none", className)}>
      <Tree x={6} size={1.1} />
      <MainBuilding />
      <Tree x={448} size={0.9} />
      <path d="M-24 150.5 H484" />
    </svg>
  );
}
