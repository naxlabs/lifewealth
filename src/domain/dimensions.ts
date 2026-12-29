/** The five kinds of wealth, in the fixed order used everywhere in the UI. */
export const DIMENSIONS = [
  { id: "financial", label: "Financial", short: "Fin", hue: 75, prompt: "Did I move my money life forward?" },
  { id: "social", label: "Social", short: "Soc", hue: 350, prompt: "Did I invest in my relationships?" },
  { id: "time", label: "Time", short: "Time", hue: 240, prompt: "Did I control my time and attention?" },
  { id: "health", label: "Health", short: "Hlth", hue: 145, prompt: "Did I take care of my body and mind?" },
  {
    id: "spiritual",
    label: "Spiritual fulfillment",
    short: "Spir",
    hue: 295,
    prompt: "Did I feel purpose, growth or peace?",
  },
] as const;

export type Dimension = (typeof DIMENSIONS)[number];
export type DimensionId = Dimension["id"];

export const DIMENSION_IDS: readonly DimensionId[] = DIMENSIONS.map((d) => d.id);

export function getDimension(id: DimensionId): Dimension {
  const dim = DIMENSIONS.find((d) => d.id === id);
  if (!dim) throw new Error(`Unknown dimension: ${id}`);
  return dim;
}

export function isDimensionId(value: string): value is DimensionId {
  return (DIMENSION_IDS as readonly string[]).includes(value);
}
