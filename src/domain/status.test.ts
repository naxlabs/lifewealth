import { describe, expect, it } from "vitest";
import { dayStatus } from "./scoring";
import { statusMessage } from "./status";

describe("statusMessage", () => {
  it("matches the Home mockup for the sample day", () => {
    const status = dayStatus({ financial: 90, social: 35, time: 30, health: 25, spiritual: 55 }, 50);
    expect(statusMessage(status, 50)).toBe("Not yet: 2 of 5 at the Avg line · Health is at 25");
  });

  it("celebrates a fulfilled day", () => {
    const status = dayStatus({ financial: 60, social: 60, time: 60, health: 60, spiritual: 60 }, 50);
    expect(statusMessage(status, 50)).toBe("Fulfilled · every area is at or above 50");
  });

  it("prompts on an empty day", () => {
    expect(statusMessage(dayStatus({}, 50), 50)).toBe("Not scored yet · tap Score your day");
  });

  it("names the first unscored area", () => {
    const status = dayStatus({ financial: 90, social: 90, time: 90 }, 50);
    expect(statusMessage(status, 50)).toBe("Not yet: 3 of 5 at the Avg line · Health not scored (+1 more)");
  });
});
