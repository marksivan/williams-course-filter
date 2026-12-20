import { afterEach, describe, expect, it } from "vitest";
import { latestReusableSchedule, readStoredImports, writeStoredImports } from "../../src/lib/availabilityStorage";

describe("imported schedule storage", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("migrates semester-scoped v1 imports into the schedule library", () => {
    localStorage.setItem(
      "williams-course-finder:imports:v1",
      JSON.stringify({
        "2026-fall": {
          commitments: [
            {
              id: "c1",
              title: "CSCI 134",
              days: ["M", "W", "F"],
              startMinutes: 10 * 60,
              endMinutes: 10 * 60 + 50,
              source: "csv",
            },
          ],
          appliedRanges: [
            {
              id: "free-M-540-600",
              days: ["M"],
              startMinutes: 9 * 60,
              endMinutes: 10 * 60,
            },
          ],
        },
      }),
    );

    const stored = readStoredImports();
    expect(stored.schedules).toHaveLength(1);
    expect(stored.schedules[0]).toMatchObject({
      filename: "Imported schedule",
      originTermId: "2026-fall",
      source: "csv",
    });
    expect(stored.schedules[0].commitments[0].title).toBe("CSCI 134");
    expect(stored.terms["2026-fall"]?.scheduleId).toBe("legacy-2026-fall");
    expect(stored.terms["2026-fall"]?.appliedRanges).toHaveLength(1);
  });

  it("keeps a saved schedule available for reuse after another semester is selected", () => {
    writeStoredImports({
      schedules: [
        {
          id: "fall-schedule",
          filename: "factrak.ics",
          source: "ics",
          originTermId: "2026-fall",
          importedAt: "2026-12-20T16:00:00.000Z",
          dayStartMinutes: 9 * 60,
          dayEndMinutes: 17 * 60,
          commitments: [
            {
              id: "c1",
              title: "CSCI 134",
              days: ["M"],
              startMinutes: 10 * 60,
              endMinutes: 10 * 60 + 50,
              source: "ics",
            },
          ],
        },
      ],
      terms: {
        "2026-fall": {
          scheduleId: "fall-schedule",
          appliedRanges: null,
          reused: false,
        },
      },
    });

    const stored = readStoredImports();
    expect(latestReusableSchedule(stored, "2026-winter")?.filename).toBe("factrak.ics");
    expect(latestReusableSchedule(stored, "2026-fall")).toBeNull();
  });
});
