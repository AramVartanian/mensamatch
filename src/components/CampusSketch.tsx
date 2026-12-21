import { cn } from "@/lib/utils";

/** Evenly spaced positions, for rows of windows, pilasters and mullions. */
export const steps = (from: number, to: number, gap: number): number[] => Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, index) => from + index * gap);

/** Soft colour under the lines, like a light watercolour wash. */
const WASH = { fill: "currentColor", fillOpacity: 0.08, stroke: "none" } as const;
const WASH_STRONG = { fill: "currentColor", fillOpacity: 0.14, stroke: "none" } as const;

/** A window with a round top, the main building's own shape. */
export const archedWindow = (x: number, y: number, width: number, height: number): string => {
  const r = width / 2;
  return `M${x} ${y + height} V${y + r} A${r} ${r} 0 0 1 ${x + width} ${y + r} V${y + height} Z`;
};

/**
 * The ETH main building's dome as it rises over the Polyterrasse: a drum ringed with pilasters, a ribbed cupola and
 * the lantern on top. Drawn around (cx, base); `scale` 1 is the size used in the footer.
 */
export function HgDome({ cx, base, scale = 1 }: { cx: number; base: number; scale?: number }) {
  const s = (value: number) => value * scale;
  const drumTop = base - s(24);
  const half = s(34);
  const domeHalf = s(38);
  const apex = drumTop - s(26);
  return (
    <g>
      <path d={`M${cx - domeHalf} ${drumTop} C${cx - domeHalf + s(2)} ${apex + s(2)} ${cx + domeHalf - s(2)} ${apex + s(2)} ${cx + domeHalf} ${drumTop} Z`} {...WASH_STRONG} />
      <rect x={cx - half} y={drumTop} width={half * 2} height={base - drumTop} {...WASH} />
      {/* drum: cornice, pilasters and small windows between them */}
      <path d={`M${cx - half} ${base} V${drumTop} H${cx + half} V${base}`} />
      <path d={`M${cx - half - s(3)} ${drumTop} H${cx + half + s(3)}`} />
      {steps(cx - half + s(6), cx + half - s(6), s(10)).map((x) => (
        <path key={x} d={`M${x} ${base - s(2)} V${drumTop + s(3)}`} opacity={0.6} />
      ))}
      {steps(cx - half + s(9), cx + half - s(12), s(10)).map((x) => (
        <path key={x} d={archedWindow(x, drumTop + s(7), s(4), s(10))} opacity={0.8} />
      ))}
      {/* cupola with its ribs */}
      <path d={`M${cx - domeHalf} ${drumTop} C${cx - domeHalf + s(2)} ${apex + s(2)} ${cx + domeHalf - s(2)} ${apex + s(2)} ${cx + domeHalf} ${drumTop}`} />
      {[-0.55, -0.22, 0.22, 0.55].map((share) => (
        <path key={share} d={`M${cx + share * domeHalf * 1.6} ${drumTop} Q${cx + share * domeHalf * 0.9} ${apex + s(6)} ${cx} ${apex + s(1)}`} opacity={0.7} />
      ))}
      <path d={`M${cx} ${drumTop} V${apex + s(1)}`} opacity={0.7} />
      {/* lantern and finial */}
      <path d={`M${cx - s(5)} ${apex + s(3)} V${apex - s(7)} H${cx + s(5)} V${apex + s(3)}`} />
      <path d={`M${cx - s(7)} ${apex - s(7)} Q${cx} ${apex - s(15)} ${cx + s(7)} ${apex - s(7)}`} />
      <path d={`M${cx} ${apex - s(12)} V${apex - s(18)}`} />
    </g>
  );
}

/** Hönggerberg's tall teaching block (HPH): a gridded slab on a glass ground floor, with the roof plant on top. */
export function HonggBlock({ x, base, width = 102, height = 96 }: { x: number; base: number; width?: number; height?: number }) {
  const top = base - height;
  return (
    <g>
      <rect x={x} y={top} width={width} height={height} {...WASH} />
      <rect x={x + 4} y={base - 16} width={width - 8} height={16} {...WASH_STRONG} />
      <path d={`M${x} ${base} V${top} H${x + width} V${base}`} />
      <path d={`M${x - 4} ${top} H${x + width + 4}`} />
      {steps(top + 12, base - 26, 12).map((y) => (
        <path key={y} d={`M${x + 4} ${y} H${x + width - 4}`} opacity={0.55} />
      ))}
      {steps(x + 12, x + width - 12, 12).map((lineX) => (
        <path key={lineX} d={`M${lineX} ${top + 6} V${base - 20}`} opacity={0.35} />
      ))}
      <path d={`M${x + 4} ${base - 16} H${x + width - 4}`} />
      <path d={`M${x + width * 0.3} ${top} V${top - 10} H${x + width * 0.62} V${top}`} />
    </g>
  );
}

/** A round tree on a stem, with a light wash in its crown. */
export function Tree({ x, size = 1 }: { x: number; size?: number }) {
  const r = 13 * size;
  const crown = `M${x - r} ${150 - 26 * size} a${r} ${r * 0.9} 0 1 1 ${r * 2} 0 a${r} ${r * 0.6} 0 0 1 ${-r * 2} 0`;
  return (
    <g>
      <path d={crown} {...WASH_STRONG} />
      <path d={`M${x} 150 V${150 - 18 * size}`} />
      <path d={crown} />
    </g>
  );
}

/** The main building's east front, as seen from the Polyterrasse: long wings, the raised centre with arched windows, and the dome. */
export function MainBuilding() {
  return (
    <g>
      <rect x={40} y={86} width={380} height={64} {...WASH} />
      <rect x={168} y={60} width={124} height={90} {...WASH} />
      {/* wings: rusticated ground floor, upper floor, cornice and roof line */}
      <path d="M40 150 V86 H420 V150" />
      <path d="M36 86 H424 M40 80 H420" />
      <path d="M40 112 H168 M292 112 H420" />
      <path d="M40 124 H168 M292 124 H420 M40 137 H168 M292 137 H420" opacity={0.35} />
      {[...steps(52, 152, 18), ...steps(304, 404, 18)].map((x) => (
        <path key={`u${x}`} d={archedWindow(x, 91, 8, 16)} />
      ))}
      {[...steps(52, 152, 18), ...steps(304, 404, 18)].map((x) => (
        <rect key={`g${x}`} x={x} y={118} width={8} height={11} rx={1} opacity={0.8} />
      ))}
      {/* the raised centre */}
      <path d="M168 150 V60 H292 V150" />
      <path d="M164 60 H296 M172 52 H288 V60 M172 52 V60" />
      {steps(180, 268, 22).map((x) => (
        <path key={`c${x}`} d={archedWindow(x, 68, 12, 34)} />
      ))}
      <path d="M168 108 H292" />
      {steps(186, 262, 38).map((x) => (
        <path key={`d${x}`} d={archedWindow(x, 118, 14, 32)} />
      ))}
      <HgDome cx={230} base={52} />
    </g>
  );
}

/**
 * The two ETH campuses as a drawing along the bottom of the footer: the main building with its dome on the left, the
 * Polybahn climbing the hill in the middle, Hönggerberg's long glass building and teaching block on the right.
 * Lines with light washes, in one colour, so it reads as a painted sketch on the blue.
 */
export function CampusSketch({ className }: { className?: string }) {
  return (
    <svg viewBox="0 -30 1200 190" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn("w-full", className)}>
      {/* the hill behind, as a wash, and the ground */}
      <path d="M430 150 C520 120 600 96 700 82 C780 72 860 80 1200 64 V150 Z" {...WASH} />
      <path d="M0 150.5 H1200" />

      <MainBuilding />

      <Tree x={444} size={1.1} />
      <Tree x={470} size={0.8} />

      {/* the Polybahn on its track up the hill */}
      <g>
        <path d="M490 150 L730 70 M496 156 L736 76" opacity={0.7} />
        {steps(510, 710, 25).map((x) => {
          const y = 150 - ((x - 490) / 240) * 80;
          return <path key={x} d={`M${x} ${y + 1} l4 6`} opacity={0.6} />;
        })}
        <g transform="translate(598 112) rotate(-18.4)">
          <path d="M-34 -2 H34 V-28 Q34 -34 28 -34 H-28 Q-34 -34 -34 -28 Z" {...WASH_STRONG} />
          <path d="M-34 -2 H34 V-28 Q34 -34 28 -34 H-28 Q-34 -34 -34 -28 Z" />
          <rect x={-26} y={-28} width={14} height={13} rx={1.5} />
          <rect x={-7} y={-28} width={14} height={13} rx={1.5} />
          <rect x={12} y={-28} width={14} height={13} rx={1.5} />
          <circle cx={-20} cy={3} r={3} />
          <circle cx={20} cy={3} r={3} />
        </g>
      </g>

      <Tree x={760} />

      {/* Hönggerberg: the long building with its glass bands, then the teaching block behind it */}
      <g>
        <rect x={786} y={100} width={218} height={50} {...WASH} />
        <rect x={786} y={116} width={218} height={14} {...WASH_STRONG} />
        <path d="M786 150 V100 H1004 V150" />
        <path d="M782 100 H1008" />
        <path d="M786 116 H1004 M786 130 H1004" />
        {steps(804, 990, 18).map((x) => (
          <path key={x} d={`M${x} 100 V150`} opacity={0.45} />
        ))}
        <HonggBlock x={1016} base={150} />
      </g>

      <Tree x={1146} size={0.9} />
      <Tree x={1172} size={1.15} />
    </svg>
  );
}
