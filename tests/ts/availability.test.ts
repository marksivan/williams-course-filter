import { describe, expect, it } from "vitest";
import { validateAvailabilityDraft } from "../../src/lib/availability";

describe("availability validation", () => {
  it("rejects a range with no selected day", () => {
    expect(validateAvailabilityDraft([], "09:00", "17:00")).toBe("Select at least one day.");
  });

  it("rejects an end time that is not after the start time", () => {
    expect(validateAvailabilityDraft(["M"], "17:00", "09:00")).toBe(
      "Start time must be earlier than end time.",
    );
    expect(validateAvailabilityDraft(["M"], "09:00", "09:00")).toBe(
      "Start time must be earlier than end time.",
    );
  });

  it("accepts a valid weekday range", () => {
    expect(validateAvailabilityDraft(["T", "R"], "09:00", "17:00")).toBeNull();
  });
});
