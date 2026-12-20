import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseIcsSchedule, parseScheduleFile, suggestReferenceWeekStart } from "../../src/lib/import";

const multiyear = readFileSync("tests/fixtures/google-multiyear.ics", "utf8");
const factrak = readFileSync("tests/fixtures/wso-factrak-export.ics", "utf8");

describe("ICS reference week import", () => {
  it("keeps only events that occur during the selected reference week", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "reference-week",
      referenceWeekStart: "2026-09-14",
      excludeOneTime: false,
    });
    const titles = parsed.commitments.map((item) => item.title).sort();
    expect(titles).toEqual(["CSCI 134", "CSCI 134", "Dentist", "UTC office hours"]);
    expect(parsed.commitments.find((item) => item.title === "Old seminar")).toBeUndefined();
    expect(parsed.commitments.find((item) => item.title === "Spring lab")).toBeUndefined();
    expect(parsed.commitments.find((item) => item.title === "Cancelled review")).toBeUndefined();
  });

  it("drops expired recurring events from the reference week", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "reference-week",
      referenceWeekStart: "2026-09-07",
      excludeOneTime: true,
    });
    expect(parsed.commitments.map((item) => item.title)).toEqual(["CSCI 134"]);
    expect(parsed.commitments[0]?.days).toEqual(["M", "W", "F"]);
  });

  it("applies EXDATE and recurrence exceptions inside the reference week", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "reference-week",
      referenceWeekStart: "2026-09-14",
      excludeOneTime: true,
    });
    const lecture = parsed.commitments.filter((item) => item.title === "CSCI 134");
    expect(lecture).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ days: ["M"], startMinutes: 10 * 60, endMinutes: 10 * 60 + 50 }),
        expect.objectContaining({ days: ["F"], startMinutes: 14 * 60, endMinutes: 14 * 60 + 50 }),
      ]),
    );
    expect(lecture.some((item) => item.days.includes("W"))).toBe(false);
    expect(lecture.some((item) => item.days.includes("F") && item.startMinutes === 10 * 60)).toBe(false);
  });

  it("converts UTC meetings into America/New_York wall times", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "reference-week",
      referenceWeekStart: "2026-09-14",
      excludeOneTime: false,
    });
    const officeHours = parsed.commitments.find((item) => item.title === "UTC office hours");
    expect(officeHours?.days).toEqual(["W"]);
    expect(officeHours?.startMinutes).toBe(14 * 60);
    expect(officeHours?.endMinutes).toBe(15 * 60);
  });

  it("limits recurring-only imports to series active in the reference week", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "recurring",
      referenceWeekStart: "2026-09-14",
      excludeOneTime: false,
    });
    expect(parsed.commitments.map((item) => item.title)).toEqual(["CSCI 134"]);
    expect(parsed.commitments[0]?.days).toEqual(["M", "W", "F"]);
    expect(parsed.commitments[0]?.startMinutes).toBe(10 * 60);
  });

  it("can import the entire schedule while excluding one-time appointments", () => {
    const parsed = parseIcsSchedule(multiyear, {
      mode: "entire",
      referenceWeekStart: "2026-09-14",
      excludeOneTime: true,
    });
    expect(parsed.commitments.map((item) => item.title).sort()).toEqual([
      "CSCI 134",
      "Old seminar",
      "Spring lab",
    ]);
  });

  it("keeps WSO Factrak recurring meetings for a week inside the term", () => {
    const parsed = parseScheduleFile("wso-factrak-export.ics", factrak, "text/calendar", {
      mode: "reference-week",
      referenceWeekStart: "2026-09-07",
      excludeOneTime: false,
    });
    expect(parsed.commitments.map((item) => item.title).sort()).toEqual(["CSCI 134 LEC", "MATH 140 LEC"]);
    expect(suggestReferenceWeekStart(factrak, new Date("2026-12-20T12:00:00Z")) >= "2026-09-07").toBe(true);
  });

  it("does not import WSO meetings after the recurrence UNTIL date", () => {
    const parsed = parseIcsSchedule(factrak, {
      mode: "reference-week",
      referenceWeekStart: "2026-12-21",
      excludeOneTime: false,
    });
    expect(parsed.commitments).toHaveLength(0);
  });
});
