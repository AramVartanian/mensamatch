import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/**
 * Ink drawings used as quiet backgrounds. Each file holds only the lines, as transparency, and is used as a mask,
 * so the lines take the colour of the surrounding text (set it with a text-* class, e.g. text-white/15).
 */
const ART = {
  /** the ETH main building from the Polyterrasse: the dome, the Semper centre and the side wings coming forward */
  hg: { src: "/art/hg-front.webp", ratio: "1272 / 499" },
  /** the Zurich skyline along the Limmat, with the ETH dome on the hill */
  zurich: { src: "/art/zh-lines.webp", ratio: "1344 / 390" },
} as const;

export type LineArtName = keyof typeof ART;

export function LineArt({ art, className }: { art: LineArtName; className?: string }) {
  const { src, ratio } = ART[art];
  const style = { "--art": `url(${src})`, aspectRatio: ratio } as CSSProperties;
  return <div aria-hidden="true" className={cn("line-art pointer-events-none", className)} style={style} />;
}
