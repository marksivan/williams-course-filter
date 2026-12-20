import { describe, expect, it } from "vitest";
import { mergeAvailability } from "../../src/lib/availability";
import { defaultTermId, findMatches } from "../../src/lib/matching";
import { EMPTY_FILTERS } from "../../src/types/course";
import { course, meeting, range } from "./helpers";

describe("availability merging", () => {
  it("merges overlapping and adjacent ranges for each day", () => {
    const merged = mergeAvailability([
      range("1", ["M"], 13 * 60, 15 * 60),
      range("2", ["M"], 14 * 60 + 30, 17 * 60),
      range("3", ["T"], 10 * 60, 12 * 60),
      range("4", ["T"], 12 * 60, 13 * 60),
    ]);
    expect(merged.M).toEqual([{ startMinutes: 13 * 60, endMinutes: 17 * 60 }]);
    expect(merged.T).toEqual([{ startMinutes: 10 * 60, endMinutes: 13 * 60 }]);
  });
});

describe("course matching", () => {
  const mondayMorning = [range("mw", ["M", "W"], 8 * 60, 12 * 60)];

  it("matches a course that fits a single availability range", () => {
    const results = findMatches(
      [course({ id: "1", subject: "CSCI", number: "136" })],
      mondayMorning,
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("confirmed");
  });

  it("does not treat offerings as confirmed matches when no availability is set", () => {
    const results = findMatches(
      [course({ id: "1", subject: "CSCI", number: "136" })],
      [],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("available");
  });

  it("requires every meeting day to fit the combined availability", () => {
    const results = findMatches(
      [
        course({
          id: "tr",
          subject: "AAS",
          number: "125",
          meetings: [meeting({ days: ["T", "R"], startMinutes: 11 * 60 + 20, endMinutes: 12 * 60 + 35 })],
        }),
      ],
      [range("tr", ["T", "R"], 11 * 60, 13 * 60)],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
  });

  it("requires every required meeting to fit, including a second weekly meeting", () => {
    const results = findMatches(
      [
        course({
          id: "multi",
          subject: "ARTH",
          number: "261",
          meetings: [
            meeting({ days: ["M", "W"], startMinutes: 11 * 60, endMinutes: 12 * 60 + 15 }),
            meeting({ days: ["M"], startMinutes: 19 * 60, endMinutes: 21 * 60 + 40 }),
          ],
        }),
      ],
      [range("day", ["M", "W"], 10 * 60, 13 * 60)],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(0);
  });

  it("accepts exact time boundaries", () => {
    const results = findMatches(
      [
        course({
          id: "exact",
          subject: "MATH",
          number: "140",
          meetings: [meeting({ days: ["M"], startMinutes: 14 * 60, endMinutes: 15 * 60 + 15 })],
        }),
      ],
      [range("exact", ["M"], 14 * 60, 15 * 60 + 15)],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
  });

  it("uses merged overlapping availability", () => {
    const results = findMatches(
      [
        course({
          id: "span",
          subject: "ENGL",
          number: "120",
          meetings: [meeting({ days: ["M"], startMinutes: 14 * 60, endMinutes: 16 * 60 })],
        }),
      ],
      [range("a", ["M"], 13 * 60, 15 * 60), range("b", ["M"], 15 * 60, 17 * 60)],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
  });

  it("does not require a course to occupy every selected window", () => {
    const results = findMatches(
      [course({ id: "one-window", subject: "CSCI", number: "134" })],
      [
        range("morning", ["M", "W"], 8 * 60, 12 * 60),
        range("afternoon", ["T", "F"], 14 * 60, 17 * 60),
      ],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
  });

  it("classifies TBA meetings and tutorials as potential matches", () => {
    const results = findMatches(
      [
        course({
          id: "tba",
          subject: "AFR",
          number: "150",
          sectionType: "TUT",
          tba: true,
          meetings: [meeting({ days: [], startMinutes: null, endMinutes: null, tba: true, raw: "TBA" })],
        }),
      ],
      mondayMorning,
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("potential");
  });

  it("ignores organizational meetings", () => {
    const results = findMatches(
      [
        course({
          id: "org",
          subject: "CHEM",
          number: "200",
          meetings: [
            meeting({ days: ["M", "W"], startMinutes: 9 * 60, endMinutes: 9 * 60 + 50 }),
            meeting({
              days: [],
              startMinutes: 19 * 60,
              endMinutes: 20 * 60,
              kind: "organizational",
              dayCodes: "RORG",
            }),
          ],
        }),
      ],
      mondayMorning,
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("confirmed");
  });

  it("requires a compatible lab when a primary section needs a secondary", () => {
    const lecture = course({
      id: "lec",
      subject: "CSCI",
      number: "136",
      componentRole: "primary",
      requiresSecondary: true,
    });
    const fittingLab = course({
      id: "lab-ok",
      subject: "CSCI",
      number: "136",
      section: "03",
      sectionType: "LAB",
      componentRole: "secondary",
      crsid: "lab-ok",
      meetings: [meeting({ days: ["W"], startMinutes: 13 * 60, endMinutes: 14 * 60 + 30 })],
    });
    const lateLab = course({
      id: "lab-late",
      subject: "CSCI",
      number: "136",
      section: "04",
      sectionType: "LAB",
      componentRole: "secondary",
      crsid: "lab-late",
      meetings: [meeting({ days: ["W"], startMinutes: 16 * 60, endMinutes: 17 * 60 + 30 })],
    });

    const matched = findMatches(
      [lecture, fittingLab, lateLab],
      [range("day", ["M", "W"], 8 * 60, 15 * 60)],
      EMPTY_FILTERS,
    );
    expect(matched).toHaveLength(1);
    expect(matched[0].compatibleSecondaries.map((item) => item.representative.id)).toEqual(["lab-ok"]);

    const unmatched = findMatches(
      [lecture, lateLab],
      [range("day", ["M", "W"], 8 * 60, 15 * 60)],
      EMPTY_FILTERS,
    );
    expect(unmatched).toHaveLength(0);
  });

  it("applies multiple departments, divisions, and degree requirements together", () => {
    const courses = [
      course({
        id: "ws",
        subject: "ENGL",
        number: "120",
        division: "I",
        requirements: { ws: true, dpe: false, qfr: false },
      }),
      course({
        id: "qfr",
        subject: "CSCI",
        number: "136",
        division: "III",
        requirements: { ws: false, dpe: false, qfr: true },
      }),
      course({
        id: "dpe",
        subject: "AAS",
        number: "125",
        division: "II",
        requirements: { ws: false, dpe: true, qfr: false },
      }),
    ];
    const results = findMatches(courses, [], {
      ...EMPTY_FILTERS,
      subjects: ["CSCI", "AAS"],
      divisions: ["II", "III"],
      qfr: true,
    });
    expect(results.map((item) => item.course.id)).toEqual(["qfr"]);
  });

  it("groups cross-listed aliases into one result and keeps each division", () => {
    const results = findMatches(
      [
        course({
          id: "aas",
          subject: "AAS",
          number: "125",
          division: "II",
          crsid: "020935",
          crossListed: [
            { subject: "AAS", number: "125", division: "II", url: "https://catalog.williams.edu/aas/detail/?cn=125" },
            { subject: "AMST", number: "125", division: "II", url: "https://catalog.williams.edu/amst/detail/?cn=125" },
          ],
        }),
        course({
          id: "amst",
          subject: "AMST",
          number: "125",
          division: "II",
          crsid: "020935",
          crossListed: [
            { subject: "AAS", number: "125", division: "II", url: "https://catalog.williams.edu/aas/detail/?cn=125" },
            { subject: "AMST", number: "125", division: "II", url: "https://catalog.williams.edu/amst/detail/?cn=125" },
          ],
        }),
      ],
      [],
      { ...EMPTY_FILTERS, subjects: ["AMST"] },
    );
    expect(results).toHaveLength(1);
    expect(results[0].offering.aliases.map((alias) => alias.subject)).toEqual(["AAS", "AMST"]);
    expect(results[0].course.subject).toBe("AMST");
  });

  it("keeps separate sections distinct from cross-listed aliases", () => {
    const results = findMatches(
      [
        course({ id: "01-aas", subject: "AAS", number: "125", section: "01", crsid: "020935" }),
        course({ id: "01-amst", subject: "AMST", number: "125", section: "01", crsid: "020935" }),
        course({ id: "02-aas", subject: "AAS", number: "125", section: "02", crsid: "020935" }),
      ],
      [],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(2);
  });

  it("excludes cancelled courses by default", () => {
    const results = findMatches(
      [course({ id: "gone", subject: "AAS", number: "373", cancelled: true, enrollment: "Cancelled" })],
      [],
      EMPTY_FILTERS,
    );
    expect(results).toHaveLength(0);
  });
});

describe("semester defaults", () => {
  it("selects winter study in December and spring later in the year", () => {
    const terms = [
      { id: "2026-fall", semester: "fall" },
      { id: "2026-winter", semester: "winter" },
      { id: "2026-spring", semester: "spring" },
    ];
    expect(defaultTermId(terms, new Date("2026-12-20T12:00:00"))).toBe("2026-winter");
    expect(defaultTermId(terms, new Date("2027-03-01T12:00:00"))).toBe("2026-spring");
    expect(defaultTermId(terms, new Date("2026-09-10T12:00:00"))).toBe("2026-fall");
  });
});
