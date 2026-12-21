import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CourseCard } from "../../src/components/CourseCard";
import type { MatchResult } from "../../src/types/course";
import { course } from "./helpers";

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

describe("Factrak instructor links", () => {
  it("links a verified instructor name to the Factrak profile in a new tab", () => {
    render(
      <CourseCard
        result={match({
          id: "verified",
          subject: "CSCI",
          number: "136",
          instructors: ["Ada Lovelace"],
          instructorLinks: [
            {
              name: "Ada Lovelace",
              factrakProfessorId: 1802,
              factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1802",
            },
          ],
        })}
        saved={false}
        onToggleSave={vi.fn()}
      />,
    );

    const link = screen.getByRole("link", { name: "Ada Lovelace" });
    expect(link).toHaveAttribute("href", "https://wso.williams.edu/factrak/professor/1802");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
    link.focus();
    expect(link).toHaveFocus();
  });

  it("links each instructor on a multi-instructor course independently", () => {
    render(
      <CourseCard
        result={match({
          id: "multi",
          subject: "ARTH",
          number: "102",
          instructors: ["Ada Lovelace", "Grace Hopper"],
          instructorLinks: [
            {
              name: "Ada Lovelace",
              factrakProfessorId: 1802,
              factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1802",
            },
            {
              name: "Grace Hopper",
              factrakProfessorId: 1900,
              factrakProfileUrl: "https://wso.williams.edu/factrak/professor/1900",
            },
          ],
        })}
        saved
        onToggleSave={vi.fn()}
      />,
    );

    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute(
      "href",
      "https://wso.williams.edu/factrak/professor/1802",
    );
    expect(screen.getByRole("link", { name: "Grace Hopper" })).toHaveAttribute(
      "href",
      "https://wso.williams.edu/factrak/professor/1900",
    );
  });

  it("keeps missing and ambiguous instructor names as plain text", () => {
    render(
      <CourseCard
        result={match({
          id: "plain",
          subject: "HIST",
          number: "101",
          instructors: ["Unknown Instructor", "James Wilson"],
          instructorLinks: [{ name: "Unknown Instructor" }, { name: "James Wilson" }],
        })}
        saved={false}
        onToggleSave={vi.fn()}
      />,
    );

    expect(screen.getByText("Unknown Instructor")).toBeInTheDocument();
    expect(screen.getByText(/James Wilson/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Unknown Instructor" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "James Wilson" })).not.toBeInTheDocument();
  });

  it("does not render a link when the stored profile URL does not match the professor ID", () => {
    render(
      <CourseCard
        result={match({
          id: "mismatch",
          subject: "MATH",
          number: "150",
          instructors: ["Ada Lovelace"],
          instructorLinks: [
            {
              name: "Ada Lovelace",
              factrakProfessorId: 1802,
              factrakProfileUrl: "https://example.com/not-factrak",
            },
          ],
        })}
        saved={false}
        onToggleSave={vi.fn()}
      />,
    );

    expect(screen.queryByRole("link", { name: "Ada Lovelace" })).not.toBeInTheDocument();
    expect(screen.getByText(/Ada Lovelace/)).toBeInTheDocument();
  });
});
