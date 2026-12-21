import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CourseCard } from "../../src/components/CourseCard";
import { DepartmentMultiSelect } from "../../src/components/DepartmentMultiSelect";
import { FilterPanel } from "../../src/components/FilterPanel";
import { ResultsToolbar } from "../../src/components/ResultsToolbar";
import { consentTone, courseTypeLabel, enrollmentTone, offeringIdentifier } from "../../src/lib/format";
import { sortResults } from "../../src/lib/sort";
import { EMPTY_FILTERS } from "../../src/types/course";
import type { MatchResult } from "../../src/types/course";
import { course, meeting } from "./helpers";

function match(partial: Parameters<typeof course>[0]): MatchResult {
  const section = course(partial);
  return {
    offering: { id: section.id, representative: section, aliases: [section] },
    course: section,
    status: "available",
    compatibleSecondaries: [],
    reasons: [],
  };
}

describe("course card redesign", () => {
  it("shows a human-readable type, independent badges, and a bookmark toggle", async () => {
    const user = userEvent.setup();
    const onToggleSave = vi.fn();
    const result = match({
      id: "afr-100",
      subject: "AFR",
      number: "100",
      title: "The Music of Stevie Wonder",
      sectionType: "SEM",
      instructors: ["Kris Allen"],
      enrollment: "Open",
      consent: "Inst",
      meetings: [
        meeting({
          days: ["M", "T", "W", "R"],
          startMinutes: 10 * 60,
          endMinutes: 12 * 60,
        }),
      ],
    });

    render(<CourseCard result={result} saved={false} onToggleSave={onToggleSave} />);

    expect(screen.getByText("AFR 100 · Section 01")).toBeInTheDocument();
    expect(screen.getByText("The Music of Stevie Wonder")).toBeInTheDocument();
    const titleLink = screen.getByRole("link", { name: "The Music of Stevie Wonder" });
    const detailsLink = screen.getByRole("link", { name: "Course details" });
    expect(titleLink).toHaveAttribute("href", detailsLink.getAttribute("href"));
    expect(titleLink).toHaveAttribute("href", "https://catalog.williams.edu/test/detail/?cn=100");
    expect(titleLink).toHaveAttribute("target", "_blank");
    expect(titleLink).toHaveAttribute("rel", "noreferrer");
    expect(screen.getByText("Kris Allen")).toBeInTheDocument();
    expect(screen.getByText(/Seminar/)).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByText("Instructor consent")).toBeInTheDocument();
    expect(screen.getByText("Mon, Tue, Wed, Thu · 10 AM–12 PM")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save course" }));
    expect(onToggleSave).toHaveBeenCalledOnce();

    titleLink.focus();
    expect(titleLink).toHaveFocus();
  });

  it("keeps open enrollment green when consent is required", () => {
    expect(enrollmentTone("Open")).toBe("open");
    expect(consentTone("Inst")).toBe("consent");
    expect(courseTypeLabel("LEC")).toBe("Lecture");
    expect(courseTypeLabel("LAB")).toBe("Laboratory");
  });

  it("includes cross-listed codes in the identifier", () => {
    const primary = course({ id: "afr", subject: "AFR", number: "100", crsid: "1" });
    const alias = course({ id: "mus", subject: "MUS", number: "100", crsid: "1" });
    expect(
      offeringIdentifier({ id: "group", representative: primary, aliases: [primary, alias] }),
    ).toBe("AFR 100 / MUS 100 · Section 01");
  });
});

describe("department multi-select", () => {
  it("selects departments, keeps them after closing, and supports keyboard choice", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <DepartmentMultiSelect subjects={["CSCI", "MATH", "PSYC"]} selected={[]} onChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: /Search departments/ }));
    expect(screen.getByText("Computer Science")).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: /Computer Science/ }));
    expect(onChange).toHaveBeenCalledWith(["CSCI"]);

    rerender(
      <DepartmentMultiSelect subjects={["CSCI", "MATH", "PSYC"]} selected={["CSCI"]} onChange={onChange} />,
    );
    await user.keyboard("{Escape}");
    expect(screen.getByText("Computer Science · CSCI")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /1 selected/ }));
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["CSCI", "MATH"]);
  });
});

describe("filter panel", () => {
  it("resets sidebar filters and keeps advanced filters visible when collapsed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <FilterPanel
        courses={[course({ id: "1", subject: "CSCI", number: "134", sectionType: "LEC" })]}
        filters={{ ...EMPTY_FILTERS, courseType: "LEC", keyword: "python" }}
        onChange={onChange}
      />,
    );

    expect(screen.getByText("Course type: Lecture")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Advanced filters \(1\)/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_FILTERS, keyword: "python" });
  });
});

describe("results sorting", () => {
  it("sorts by title and earliest meeting time", () => {
    const results = [
      match({
        id: "b",
        subject: "MATH",
        number: "140",
        title: "Zeta",
        meetings: [meeting({ days: ["M"], startMinutes: 13 * 60, endMinutes: 14 * 60 })],
      }),
      match({
        id: "a",
        subject: "CSCI",
        number: "134",
        title: "Alpha",
        meetings: [meeting({ days: ["T"], startMinutes: 9 * 60, endMinutes: 10 * 60 })],
      }),
    ];

    expect(sortResults(results, "title").map((item) => item.course.title)).toEqual(["Alpha", "Zeta"]);
    expect(sortResults(results, "time").map((item) => item.course.subject)).toEqual(["CSCI", "MATH"]);
    expect(sortResults(results, "code").map((item) => item.course.subject)).toEqual(["CSCI", "MATH"]);
  });
});

describe("results toolbar", () => {
  it("exposes search, sorting, page size, and view toggles", async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    const onResultsViewChange = vi.fn();
    render(
      <ResultsToolbar
        keyword=""
        onKeywordChange={() => undefined}
        countLabel="284 offerings"
        sortKey="code"
        onSortChange={onSortChange}
        pageSize={10}
        onPageSizeChange={() => undefined}
        resultsView="list"
        onResultsViewChange={onResultsViewChange}
        filterCount={2}
        onOpenFilters={() => undefined}
      />,
    );

    expect(screen.getByPlaceholderText("Search courses or instructors")).toBeInTheDocument();
    expect(screen.getByText("284 offerings")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Sort by"), "title");
    expect(onSortChange).toHaveBeenCalledWith("title");
    await user.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(onResultsViewChange).toHaveBeenCalledWith("calendar");
  });
});
