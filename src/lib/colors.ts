import type { LevelOrEmpty } from "@/domain/levels";

/**
 * Fill for a level. Without a hue it uses the green contribution scale;
 * with a hue (single-dimension views) it uses the same five lightness steps
 * in that hue, in OKLCH so every hue looks equally light.
 */
export function levelFill(level: LevelOrEmpty, hue?: number): string {
  if (level === -1) return "transparent";
  if (hue === undefined) return `var(--level-${level})`;
  const chroma = level === 0 ? 0.02 : 0.15;
  return `oklch(var(--dl-${level}) ${chroma} ${hue})`;
}
