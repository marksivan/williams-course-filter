import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CourseCard } from "../../src/components/CourseCard";
import { CourseResults } from "../../src/components/CourseResults";
import { availabilityCovers, consolidateAvailability } from "../../src/lib/availabilityRanges";
import { parseScheduleFile } from "../../src/lib/import";
import { splitMatchGroups } from "../../src/lib/matchGroups";
import { sortResults } from "../../src/lib/sort";
import type { MatchResult } from "../../src/types/course";
import { course, meeting, range } from "./helpers";

function match(
  partial: Parameters<typeof course>[0],
  status: MatchResult["status"],
  reasons: string[] = [],
): MatchResult {
  const section = course(partial);
  return {
    offering: { id: section.id, representative: section, aliases: [section] },
    course: section,
    status,
    compatibleSecondaries: [],
    reasons,
  };
}

describe("confirmed and potential match groups", () => {
  it("keeps confirmed matches ahead of unconfirmed schedules", () => {
    const results = [
      match({ id: "tba", subject: "AFR", number: "100", tba: true }, "potential"),
      match({ id: "fit", subject: "CSCI", number: "134" }, "confirmed"),
    ];
    const groups = splitMatchGroups(results, true);
    expect(groups.confirmed.map((item) => item.course.subject)).toEqual(["CSCI"]);
    expect(groups.potential.map((item) => item.course.subject)).toEqual(["AFR"]);
  });

  it("does not split results when no availability is set", () => {
    const results = [
      match({ id: "tba", subject: "AFR", number: "100", tba: true }, "potential"),
      match({ id: "open", subject: "CSCI", number: "134" }, "available"),
    ];
    const groups = splitMatchGroups(results, false);
    expect(groups.confirmed).toHaveLength(2);
    expect(groups.potential).toHaveLength(0);
  });

  it("sorts each group independently and paginates confirmed matches first", async () => {
    const user = userEvent.setup();
    const confirmed = Array.from({ length: 12 }, (_, index) =>
      match(
        {
          id: `fit-${index}`,
          subject: "CSCI",
          number: String(200 + index),
          title: `Confirmed ${index + 1}`,
        },
        "confirmed",
      ),
    );
    const potential = [
      match(
        { id: "tba-1", subject: "AFR", number: "100", title: "Unconfirmed seminar", tba: true },
        "potential",
        ["Meeting time is TBA, so this course is a potential match."],
      ),
    ];
    const sorted = [
      ...sortResults(confirmed, "code"),
      ...sortResults(potential, "code"),
    ];

    render(
      <CourseResults
        results={sorted}
        loading={false}
        error={null}
        hasAvailability
        excludeUnknownTimes={false}
        onExcludeUnknownTimesChange={() => undefined}
        resetKey="availability"
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
        pageSize={10}
      />,
    );

    expect(screen.getByText("Confirmed 1")).toBeInTheDocument();
    expect(screen.queryByText("Unconfirmed seminar")).not.toBeInTheDocument();
    expect(screen.getAllByText("Showing 1–10 of 12 confirmed matches").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Exclude courses with unknown meeting times")).toBeInTheDocument();
    expect(screen.getByText("Courses with unconfirmed schedules")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Courses with unconfirmed schedules/ }));
    expect(screen.getByText("Unconfirmed seminar")).toBeInTheDocument();
    expect(screen.getByText("Time TBA")).toBeInTheDocument();
    expect(screen.queryByText("Potential match")).not.toBeInTheDocument();
    expect(screen.queryByText("Days TBA · Time TBA")).not.toBeInTheDocument();
  });
});

describe("availability consolidation", () => {
  it("merges overlapping ranges and groups identical times across days", () => {
    const consolidated = consolidateAvailability([
      range("1", ["M"], 9 * 60, 12 * 60),
      range("2", ["M"], 11 * 60, 13 * 60),
      range("3", ["W"], 9 * 60, 13 * 60),
      range("4", ["T"], 9 * 60, 13 * 60),
    ]);
    expect(consolidated).toEqual([
      {
        id: "range-540-780",
        days: ["M", "T", "W"],
        startMinutes: 9 * 60,
        endMinutes: 13 * 60,
      },
    ]);
  });

  it("treats a covered range as a duplicate", () => {
    expect(
      availabilityCovers([range("1", ["M", "W"], 9 * 60, 17 * 60)], ["M"], 10 * 60, 12 * 60),
    ).toBe(true);
    expect(
      availabilityCovers([range("1", ["M"], 9 * 60, 12 * 60)], ["M"], 11 * 60, 13 * 60),
    ).toBe(false);
  });
});

describe("WSO Factrak ICS format", () => {
  it("reads TZID meetings from a Factrak-format export", () => {
    const contents = readFileSync("tests/fixtures/wso-factrak-export.ics", "utf8");
    const parsed = parseScheduleFile("wso-factrak-export.ics", contents, "text/calendar");
    expect(parsed.commitments).toHaveLength(2);
    const lecture = parsed.commitments.find((item) => item.title === "CSCI 134 LEC");
    expect(lecture?.days).toEqual(["M", "W", "F"]);
    expect(lecture?.startMinutes).toBe(10 * 60);
    expect(lecture?.endMinutes).toBe(10 * 60 + 50);
    const calculus = parsed.commitments.find((item) => item.title === "MATH 140 LEC");
    expect(calculus?.days).toEqual(["T", "R"]);
    expect(calculus?.startMinutes).toBe(11 * 60);
    expect(calculus?.endMinutes).toBe(12 * 60 + 15);
  });
});

describe("course card TBA presentation", () => {
  it("shows one neutral Time TBA badge instead of stacked warnings", () => {
    const result = match(
      {
        id: "tba",
        subject: "AFR",
        number: "100",
        title: "Unconfirmed seminar",
        tba: true,
        meetings: [meeting({ days: [], startMinutes: null, endMinutes: null, tba: true })],
      },
      "potential",
      ["Meeting time is TBA, so this course is a potential match."],
    );
    render(<CourseCard result={result} saved={false} onToggleSave={() => undefined} />);
    expect(screen.getByText("Time TBA")).toBeInTheDocument();
    expect(screen.getByText("Meeting time has not been confirmed.")).toBeInTheDocument();
    expect(screen.queryByText("Potential match")).not.toBeInTheDocument();
    expect(screen.queryByText("Days TBA · Time TBA")).not.toBeInTheDocument();
  });
});
