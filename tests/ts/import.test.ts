import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { freeTimeFromCommitments, parseScheduleFile } from "../../src/lib/import";

describe("schedule import", () => {
  it("reads recurring ICS meetings and collapses repeated weekdays", () => {
    const contents = readFileSync("tests/fixtures/schedule.ics", "utf8");
    const parsed = parseScheduleFile("schedule.ics", contents, "text/calendar");
    expect(parsed.commitments).toHaveLength(2);
    const lecture = parsed.commitments.find((item) => item.title === "CSCI 134");
    expect(lecture?.days).toEqual(["M", "W", "F"]);
    expect(lecture?.startMinutes).toBe(10 * 60);
    expect(lecture?.endMinutes).toBe(10 * 60 + 50);
  });

  it("reads CSV meetings and calculates free time around overlapping commitments", () => {
    const contents = readFileSync("tests/fixtures/schedule.csv", "utf8");
    const parsed = parseScheduleFile("schedule.csv", contents, "text/csv");
    expect(parsed.commitments.map((item) => item.title)).toEqual(["MATH 140", "ENGL 120"]);
    const free = freeTimeFromCommitments(parsed.commitments, {
      startMinutes: 9 * 60,
      endMinutes: 12 * 60,
    });
    const monday = free.filter((range) => range.days.includes("M"));
    expect(monday).toEqual([
      {
        id: "free-M-540-600",
        days: ["M"],
        startMinutes: 9 * 60,
        endMinutes: 10 * 60,
      },
      {
        id: "free-M-690-720",
        days: ["M"],
        startMinutes: 11 * 60 + 30,
        endMinutes: 12 * 60,
      },
    ]);
  });

  it("keeps unsupported screenshot and PDF imports out of the current parsers", () => {
    const parsed = parseScheduleFile("schedule.pdf", "%PDF", "application/pdf");
    expect(parsed.commitments).toHaveLength(0);
    expect(parsed.warnings[0]).toMatch(/Unsupported file type/);
    expect(parseScheduleFile("notes.txt", "hello", "text/plain").warnings[0]).toMatch(/Unsupported file type/);
  });

  it("rejects empty and malformed schedule files", () => {
    expect(parseScheduleFile("empty.csv", "   ", "text/csv").warnings[0]).toBe("The file is empty.");
    const malformed = parseScheduleFile(
      "bad.csv",
      "title,days,start,end\nBroken class,Nope,later,sooner",
      "text/csv",
    );
    expect(malformed.commitments).toHaveLength(0);
    expect(malformed.warnings.length).toBeGreaterThan(0);
  });
});
