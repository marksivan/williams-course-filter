import { describe, expect, it } from "vitest";
import { groupOfferings } from "../../src/lib/crosslist";
import { findSavedConflicts, savedOfferingsForTerm, toggleSavedCourse } from "../../src/lib/saved";
import { course, meeting } from "./helpers";

describe("saved courses", () => {
  it("keeps saved courses associated with their semester", () => {
    const afterFall = toggleSavedCourse({}, "2026-fall", "1271:1:01");
    const afterSpring = toggleSavedCourse(afterFall, "2026-spring", "1273:2:01");
    expect(afterSpring["2026-fall"]).toEqual(["1271:1:01"]);
    expect(afterSpring["2026-spring"]).toEqual(["1273:2:01"]);
  });

  it("detects overlapping saved courses and unknown meeting times", () => {
    const courses = [
      course({
        id: "a",
        subject: "CSCI",
        number: "136",
        crsid: "a",
        meetings: [meeting({ days: ["M"], startMinutes: 9 * 60, endMinutes: 10 * 60 })],
      }),
      course({
        id: "b",
        subject: "MATH",
        number: "140",
        crsid: "b",
        meetings: [meeting({ days: ["M"], startMinutes: 9 * 60 + 30, endMinutes: 10 * 60 + 20 })],
      }),
      course({
        id: "c",
        subject: "AFR",
        number: "150",
        crsid: "c",
        tba: true,
        meetings: [meeting({ days: [], startMinutes: null, endMinutes: null, tba: true })],
      }),
    ];
    const saved = savedOfferingsForTerm(courses, ["1271:a:01", "1271:b:01", "1271:c:01"]);
    const conflicts = findSavedConflicts(saved);
    expect(conflicts.some((conflict) => !conflict.uncertain)).toBe(true);
    expect(conflicts.some((conflict) => conflict.uncertain)).toBe(true);
    expect(groupOfferings(courses)).toHaveLength(3);
  });
});
