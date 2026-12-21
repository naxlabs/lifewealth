import { getDimension } from "./dimensions";
import type { DayStatus } from "./scoring";

/** The one-line status under the Home chart. */
export function statusMessage(status: DayStatus, threshold: number): string {
  if (status.fulfilled) return `Fulfilled · every area is at or above ${threshold}`;
  if (status.missing.length === status.total) return "Not scored yet · tap Score your day";
  const prefix = `Not yet: ${status.met} of ${status.total} at the Avg line`;
  const firstMissing = status.missing[0];
  if (firstMissing) {
    const more = status.missing.length > 1 ? ` (+${status.missing.length - 1} more)` : "";
    return `${prefix} · ${getDimension(firstMissing).label} not scored${more}`;
  }
  if (status.weakest) return `${prefix} · ${getDimension(status.weakest.id).label} is at ${status.weakest.value}`;
  return prefix;
}
