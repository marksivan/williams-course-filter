import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { findMatches } from "../../src/lib/matching";
import type { TermDataset } from "../../src/types/course";
import { EMPTY_FILTERS } from "../../src/types/course";

function loadTerm(file: string): TermDataset {
  return JSON.parse(readFileSync(`public/data/${file}`, "utf8")) as TermDataset;
}

describe("catalog accuracy", () => {
  it("matches official Fall 2026 details for CSCI 136 and AAS 125", () => {
    const fall = loadTerm("2026-fall.json");
    const csci = fall.courses.find((course) => course.id === "1271-CSCI-136-01");
    expect(csci?.title).toBe("Data Structures and Advanced Programming");
    expect(csci?.instructors).toEqual(["James M. Bern"]);
    expect(csci?.meetings[0]?.raw).toContain("MWF 9:00 am - 9:50 am");
    expect(csci?.division).toBe("III");
    expect(csci?.requirements.qfr).toBe(true);
    expect(csci?.classNumber).toBe("1110");
    expect(csci?.requiresSecondary).toBe(true);

    const math = fall.courses.find((course) => course.id === "1271-MATH-150-01");
    expect(math?.title).toBe("Multivariable Calculus");
    expect(math?.instructors).toEqual(["Christina Athanasouli"]);
    expect(math?.meetings[0]?.raw).toContain("MWF 9:00 am - 9:50 am Clark Hall 105");
    expect(math?.classNumber).toBe("1252");
    expect(math?.enrollment).toBe("Open");

    const aas = fall.courses.find((course) => course.id === "1271-AAS-125-01");
    expect(aas?.title).toBe("Introduction to Asian American Studies");
    expect(aas?.enrollment).toBe("Closed");
    expect(aas?.consent).toBe("Inst");
    expect(aas?.crossListed.map((item) => `${item.subject} ${item.number}`)).toEqual([
      "AAS 125",
      "AMST 125",
    ]);

    const grouped = findMatches(fall.courses, [], { ...EMPTY_FILTERS, subjects: ["AAS", "AMST"] });
    const asianAmerican = grouped.filter((result) => result.course.number === "125" && result.course.section === "01");
    expect(asianAmerican).toHaveLength(1);
    expect(asianAmerican[0].offering.aliases.map((alias) => alias.subject).sort()).toEqual(["AAS", "AMST"]);
  });
});
