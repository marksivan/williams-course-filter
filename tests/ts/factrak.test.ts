import { describe, expect, it } from "vitest";
import {
  annotateCourseInstructors,
  factrakProfileUrl,
  parseFactrakDirectory,
  resolveInstructorLink,
  verifiedFactrakProfileUrl,
  type FactrakProfessorDirectory,
} from "../../src/lib/factrak";
import { course } from "./helpers";

const directory: FactrakProfessorDirectory = {
  updatedAt: "2026-12-20T00:00:00Z",
  source: "https://wso.williams.edu/api/v2/factrak/professors",
  professors: [
    { id: 1802, name: "Ada Lovelace", unixId: "al1", nickname: "Ada" },
    { id: 1900, name: "Grace Hopper" },
    { id: 2001, name: "James Wilson" },
    { id: 2002, name: "James Wilson" },
    { id: 2100, name: "James M. Bern" },
  ],
};

describe("Factrak professor mapping", () => {
  it("links a unique verified professor name to the Factrak profile URL", () => {
    expect(resolveInstructorLink("Ada Lovelace", directory)).toEqual({
      name: "Ada Lovelace",
      factrakProfessorId: 1802,
      factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1802",
    });
    expect(factrakProfileUrl(1802)).toBe("https://wso.williams.edu/factrak/professor/1802");
  });

  it("matches a unique unix ID before falling back to the catalog name", () => {
    expect(resolveInstructorLink("A. Lovelace", directory, "al1").factrakProfessorId).toBe(1802);
  });

  it("matches a unique first and last name when the catalog includes a middle initial", () => {
    expect(resolveInstructorLink("James M. Bern", directory).factrakProfessorId).toBe(2100);
    expect(resolveInstructorLink("James Bern", directory).factrakProfessorId).toBe(2100);
  });

  it("leaves ambiguous instructor names unlinked", () => {
    expect(resolveInstructorLink("James Wilson", directory)).toEqual({ name: "James Wilson" });
  });

  it("leaves unmatched instructor names unlinked", () => {
    expect(resolveInstructorLink("Unknown Instructor", directory)).toEqual({
      name: "Unknown Instructor",
    });
  });

  it("annotates each instructor on a multi-instructor course independently", () => {
    const annotated = annotateCourseInstructors(
      course({
        id: "multi",
        subject: "CSCI",
        number: "136",
        instructors: ["Ada Lovelace", "James Wilson", "Grace Hopper"],
      }),
      directory,
    );
    expect(annotated.instructorLinks).toEqual([
      {
        name: "Ada Lovelace",
        factrakProfessorId: 1802,
        factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1802",
      },
      { name: "James Wilson" },
      {
        name: "Grace Hopper",
        factrakProfessorId: 1900,
        factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1900",
      },
    ]);
  });

  it("rejects profile URLs that do not match the verified professor ID", () => {
    expect(verifiedFactrakProfileUrl(1802, "https://wso.williams.edu/factrak/professor/1802")).toBe(
      "https://wso.williams.edu/factrak/professor/1802",
    );
    expect(verifiedFactrakProfileUrl(1802, "https://example.com/factrak/professor/1802")).toBeNull();
    expect(verifiedFactrakProfileUrl(undefined, "https://wso.williams.edu/factrak/professor/1802")).toBeNull();
  });

  it("drops rating fields if they appear in a saved directory", () => {
    const parsed = parseFactrakDirectory({
      updatedAt: "2026-12-20T00:00:00Z",
      source: "https://wso.williams.edu/api/v2/factrak/professors",
      professors: [{ id: 1802, name: "Ada Lovelace", factrakScore: 4.8, unixId: "al1" }],
    });
    expect(parsed.professors).toEqual([{ id: 1802, name: "Ada Lovelace", unixId: "al1" }]);
  });
});
