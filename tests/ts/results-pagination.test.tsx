import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CourseResults } from "../../src/components/CourseResults";
import { ScheduleImport } from "../../src/components/ScheduleImport";
import type { ImportedScheduleMeta } from "../../src/hooks/useAvailability";
import type { MatchResult, ScheduleCommitment } from "../../src/types/course";
import { DEFAULT_DAY_END, DEFAULT_DAY_START } from "../../src/types/course";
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

function ResultsHarness({
  results,
  resetKey = "fall",
}: {
  results: MatchResult[];
  resetKey?: string;
}) {
  const [pageSize, setPageSize] = useState(10);
  return (
    <>
      <label>
        Offerings per page
        <select
          aria-label="Offerings per page"
          value={pageSize}
          onChange={(event) => setPageSize(Number(event.target.value))}
        >
          <option value={10}>10 per page</option>
          <option value={20}>20 per page</option>
          <option value={50}>50 per page</option>
        </select>
      </label>
      <CourseResults
        results={results}
        loading={false}
        error={null}
        hasAvailability={false}
        excludeUnknownTimes={false}
        onExcludeUnknownTimesChange={() => undefined}
        resetKey={resetKey}
        savedIds={[]}
        conflictedIds={new Set()}
        onToggleSave={() => undefined}
        pageSize={pageSize}
      />
    </>
  );
}

describe("results pagination", () => {
  const results = Array.from({ length: 25 }, (_, index) => result(index + 1));

  it("shows the first page and moves to the next page", async () => {
    const user = userEvent.setup();
    render(<ResultsHarness results={results} />);
    expect(screen.getByText("Course 1")).toBeInTheDocument();
    expect(screen.queryByText("Course 11")).not.toBeInTheDocument();
    expect(screen.getAllByText("Showing 1–10 of 25 offerings").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "Next page" })[0]);
    expect(screen.getByText("Course 11")).toBeInTheDocument();
    expect(screen.queryByText("Course 1")).not.toBeInTheDocument();
  });

  it("returns to the first page when filters change and hides controls for one page", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ResultsHarness results={results} resetKey="fall" />);
    await user.click(screen.getAllByRole("button", { name: "Page 2" })[0]);
    expect(screen.getByText("Course 11")).toBeInTheDocument();

    rerender(<ResultsHarness results={results.slice(0, 4)} resetKey="fall-csci" />);
    expect(screen.getByText("Course 1")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pagination" })).not.toBeInTheDocument();
  });

  it("changes how many offerings appear when the page size changes", async () => {
    const user = userEvent.setup();
    render(<ResultsHarness results={results} />);
    await user.selectOptions(screen.getByLabelText("Offerings per page"), "20");
    expect(screen.getByText("Course 20")).toBeInTheDocument();
    expect(screen.queryByText("Course 21")).not.toBeInTheDocument();
    expect(screen.getAllByText("Showing 1–20 of 25 offerings").length).toBeGreaterThan(0);
  });
});

function ImportHarness() {
  const [commitments, setCommitments] = useState<ScheduleCommitment[]>([]);
  const [importMeta, setImportMeta] = useState<ImportedScheduleMeta | null>(null);
  const [cleared, setCleared] = useState(false);
  return (
    <>
      <ScheduleImport
        commitments={commitments}
        importMeta={importMeta}
        reusableSchedule={null}
        onCommitmentsChange={setCommitments}
        onSaveImport={({ filename, source, commitments: next }) => {
          setCommitments(next);
          setImportMeta({
            scheduleId: "imported",
            filename,
            source,
            originTermId: "2026-fall",
            reused: false,
            dayStartMinutes: DEFAULT_DAY_START,
            dayEndMinutes: DEFAULT_DAY_END,
            hasIcsSource: false,
          });
        }}
        onImportHoursChange={() => undefined}
        onImportOptionsChange={() => undefined}
        onReuseSchedule={() => undefined}
        onApplyAvailability={() => undefined}
        onClearImport={() => {
          setCommitments([]);
          setImportMeta(null);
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
    expect(screen.getByText("Your schedule stays on your device.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear import" }));
    expect(screen.getByText("Returned to manual availability")).toBeInTheDocument();
    expect(screen.queryByText(/commitment extracted/)).not.toBeInTheDocument();
  });
});
