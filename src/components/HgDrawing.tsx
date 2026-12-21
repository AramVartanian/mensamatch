import { archedWindow, steps } from "./CampusSketch";
import { cn } from "@/lib/utils";

/** Soft colour under the lines, like a light watercolour wash. */
const WASH = { fill: "currentColor", fillOpacity: 0.06, stroke: "none" } as const;
const WASH_STRONG = { fill: "currentColor", fillOpacity: 0.12, stroke: "none" } as const;

/** The great dome over the Polyterrasse: drum with pilasters and arched windows, the cupola with its ribs, the lantern. */
function Dome() {
  const dome = "M414 108 C414 52 458 26 500 26 C542 26 586 52 586 108";
  return (
    <g>
      <path d={`${dome} Z`} {...WASH_STRONG} />
      <rect x={418} y={112} width={164} height={46} {...WASH} />
      {/* drum */}
      <path d="M418 158 V112 H582 V158" />
      <path d="M408 112 H592 M412 108 H588" />
      {steps(422, 578, 19.5).map((x) => (
        <path key={`p${x}`} d={`M${x} 154 V116`} opacity={0.55} />
      ))}
      {steps(427, 568, 19.5).map((x) => (
        <path key={`w${x}`} d={archedWindow(x, 120, 9.5, 28)} />
      ))}
      {/* cupola and ribs */}
      <path d={dome} />
      {[-0.62, -0.3, 0.3, 0.62].map((share) => (
        <path key={share} d={`M${500 + share * 86} 108 Q${500 + share * 52} 40 500 28`} opacity={0.5} />
      ))}
      {/* lantern: a ring of small columns, its own small dome and the finial */}
      <path d="M484 26 V12 H516 V26" />
      {steps(488, 512, 6).map((x) => (
        <path key={`l${x}`} d={`M${x} 24 V14`} opacity={0.6} />
      ))}
      <path d="M481 12 H519 M484 12 Q500 -4 516 12" />
      <path d="M500 2 V-10 M497 -10 H503" />
    </g>
  );
}

/** The rotunda below the dome: rusticated base with three arched doors, the balcony, and the colonnade. */
function Rotunda() {
  return (
    <g>
      <rect x={400} y={158} width={200} height={142} {...WASH} />
      <path d="M398 170 V158 H602 V170" />
      <path d="M404 170 H596" />
      {/* colonnade */}
      {steps(412, 584, 21.5).map((x) => (
        <g key={`c${x}`}>
          <path d={`M${x} 176 V228 M${x + 6} 176 V228`} />
          <path d={`M${x - 2} 172 H${x + 8} V176 H${x - 2} Z`} />
        </g>
      ))}
      {/* balcony with its balusters */}
      <path d="M396 228 H604 M396 236 H604" />
      {steps(402, 598, 8).map((x) => (
        <path key={`b${x}`} d={`M${x} 228 V236`} opacity={0.45} />
      ))}
      {/* rusticated base and doors */}
      <path d="M400 300 V236 M600 300 V236" />
      {steps(246, 294, 12).map((y) => (
        <path key={`r${y}`} d={`M400 ${y} H600`} opacity={0.3} />
      ))}
      {[435, 489, 543].map((x) => (
        <path key={`d${x}`} d={archedWindow(x, 252, 22, 48)} {...WASH_STRONG} />
      ))}
      {[435, 489, 543].map((x) => (
        <path key={`do${x}`} d={archedWindow(x, 252, 22, 48)} />
      ))}
    </g>
  );
}

/** One wing: hipped roof, three floors, arched windows on the ground floor. `from` and `to` are its ends. */
function Wing({ from, to }: { from: number; to: number }) {
  const left = Math.min(from, to);
  const right = Math.max(from, to);
  const farEnd = from < to ? left : right;
  const roof = from < to ? `M${left - 8} 190 L${left + 30} 166 H${right - 4} V190` : `M${right + 8} 190 L${right - 30} 166 H${left + 4} V190`;
  const xs = steps(left + 16, right - 26, 24);
  return (
    <g>
      <rect x={left} y={190} width={right - left} height={110} {...WASH} />
      <path d={`${roof} Z`} {...WASH_STRONG} />
      <path d={roof} />
      <path d={`M${farEnd} 300 V190 M${left - 8} 190 H${right + 8}`} />
      <path d={`M${left} 224 H${right} M${left} 258 H${right}`} opacity={0.6} />
      {xs.map((x) => (
        <rect key={`u${x}`} x={x} y={198} width={10} height={18} rx={1} />
      ))}
      {xs.map((x) => (
        <rect key={`m${x}`} x={x} y={231} width={10} height={20} rx={1} />
      ))}
      {xs.map((x) => (
        <path key={`g${x}`} d={archedWindow(x, 266, 10, 26)} />
      ))}
    </g>
  );
}

/** The library's green dome, behind the left wing. */
function SmallDome() {
  return (
    <g>
      <path d="M208 150 C208 122 252 122 252 150 Z" {...WASH_STRONG} />
      <path d="M212 166 V150 H248 V166" />
      <path d="M208 150 C208 122 252 122 252 150" />
      <path d="M226 128 V120 H234 V128 M230 120 V114" />
    </g>
  );
}

/** A tree in front of the building: a loose crown on a trunk. */
function Tree({ x, size = 1 }: { x: number; size?: number }) {
  const r = 26 * size;
  const crown = `M${x - r} ${300 - 40 * size} c0 -${r * 1.3} ${r * 2} -${r * 1.3} ${r * 2} 0 c${r * 0.3} ${r * 0.9} -${r * 2.3} ${r * 0.9} -${r * 2} 0`;
  return (
    <g>
      <path d={crown} {...WASH_STRONG} />
      <path d={crown} />
      <path d={`M${x} 300 V${300 - 30 * size}`} />
    </g>
  );
}

/**
 * The ETH main building as seen from the Polyterrasse, drawn as a light line sketch for the blue panels:
 * the two wings, the rotunda with its colonnade, the great dome and the library dome behind.
 */
export function HgDrawing({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -20 1000 322" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("pointer-events-none", className)}>
      <SmallDome />
      <Wing from={400} to={122} />
      <Wing from={600} to={878} />
      <Rotunda />
      <Dome />
      <Tree x={70} size={1.1} />
      <Tree x={940} size={0.95} />
      <path d="M0 300.5 H1000" />
    </svg>
  );
}
