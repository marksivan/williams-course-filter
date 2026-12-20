import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CourseResults } from "../../src/components/CourseResults";
import { ScheduleImport } from "../../src/components/ScheduleImport";
import type { MatchResult, ScheduleCommitment } from "../../src/types/course";
import { course } from "./helpers";

function result(index: number): MatchResult {
  const section = course({
    id: `course-${index}`,
    subject: "CSCI",
    number: String(index),
    title: `Course ${index}`,
  });
  return {
    offering: { id: section.id, representative: section, aliases: [section] },
    course: section,
    status: "available",
    compatibleSecondaries: [],
    reasons: [],
  };
}

describe("results pagination", () => {
  const results = Array.from({ length: 25 }, (_, index) => result(index + 1));

  it("shows the first page and moves to the next page", async () => {
    const user = userEvent.setup();
    render(
      <CourseResults
        results={results}
        loading={false}
        error={null}
        hasAvailability={false}
        resetKey="fall"
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
      />,
    );
    expect(screen.getByText("Course 1")).toBeInTheDocument();
    expect(screen.queryByText("Course 11")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–10 of 25 offerings")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByText("Course 11")).toBeInTheDocument();
    expect(screen.queryByText("Course 1")).not.toBeInTheDocument();
  });

  it("returns to the first page when filters change and hides controls for one page", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CourseResults
        results={results}
        loading={false}
        error={null}
        hasAvailability={false}
        resetKey="fall"
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Page 2" }));
    expect(screen.getByText("Course 11")).toBeInTheDocument();

    rerender(
      <CourseResults
        results={results.slice(0, 4)}
        loading={false}
        error={null}
        hasAvailability={false}
        resetKey="fall-csci"
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
      />,
    );
    expect(screen.getByText("Course 1")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pagination" })).not.toBeInTheDocument();
  });

  it("changes how many offerings appear when the page size changes", async () => {
    const user = userEvent.setup();
    render(
      <CourseResults
        results={results}
        loading={false}
        error={null}
        hasAvailability={false}
        resetKey="fall"
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
      />,
    );
    await user.selectOptions(screen.getByLabelText("Offerings per page"), "20");
    expect(screen.getByText("Course 20")).toBeInTheDocument();
    expect(screen.queryByText("Course 21")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–20 of 25 offerings")).toBeInTheDocument();
  });
});

function ImportHarness() {
  const [commitments, setCommitments] = useState<ScheduleCommitment[]>([]);
  const [cleared, setCleared] = useState(false);
  return (
    <>
      <ScheduleImport
        commitments={commitments}
        onCommitmentsChange={setCommitments}
        onApplyAvailability={() => undefined}
        onClearImport={() => {
          setCommitments([]);
          setCleared(true);
        }}
      />
      {cleared && <p>Returned to manual availability</p>}
    </>
  );
}

describe("schedule import clearing", () => {
  it("reports an invalid file and clears an imported schedule", async () => {
    const user = userEvent.setup();
    render(<ImportHarness />);

    const input = screen.getByLabelText("Schedule file");
    await user.upload(input, new File(["%PDF"], "notes.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Unsupported file type");

    await user.upload(
      input,
      new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findByText(/1 commitment extracted/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear import" }));
    expect(screen.getByText("Returned to manual availability")).toBeInTheDocument();
    expect(screen.queryByText(/commitment extracted/)).not.toBeInTheDocument();
  });
});
