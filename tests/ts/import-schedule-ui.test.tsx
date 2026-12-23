import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ScheduleUpload } from "../../src/components/ScheduleUpload";
import { formatWeekRange } from "../../src/lib/import";
import type { ImportedScheduleMeta } from "../../src/hooks/useAvailability";

function renderUpload(importMeta: ImportedScheduleMeta | null = null) {
  return render(
    <ScheduleUpload
      commitments={
        importMeta
          ? [
              {
                id: "c1",
                title: "CSCI 134",
                days: ["M", "W", "F"],
                startMinutes: 600,
                endMinutes: 650,
                source: "ics",
              },
            ]
          : []
      }
      importMeta={importMeta}
      reusableSchedule={null}
      onCommitmentsChange={vi.fn()}
      onSaveImport={vi.fn()}
      onImportHoursChange={vi.fn()}
      onImportOptionsChange={vi.fn()}
      onReuseSchedule={vi.fn()}
      onApplyAvailability={vi.fn()}
      onClearImport={vi.fn()}
    />,
  );
}

const icsMeta: ImportedScheduleMeta = {
  scheduleId: "sched-1",
  filename: "factrak.ics",
  source: "ics",
  originTermId: "2026-fall",
  reused: false,
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 17 * 60,
  importMode: "reference-week",
  referenceWeekStart: "2026-09-14",
  excludeOneTime: false,
  hasIcsSource: true,
};

describe("import schedule interface", () => {
  it("shows both provider cards and keeps export instructions collapsed", async () => {
    const user = userEvent.setup();
    renderUpload();

    const wso = screen.getByRole("button", { name: "WSO Factrak, Class schedule" });
    const google = screen.getByRole("button", { name: "Google Calendar, Personal schedule" });
    expect(wso).toHaveAttribute("aria-pressed", "true");
    expect(google).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "How to export from WSO Factrak" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText("Select Your Courses.")).not.toBeInTheDocument();
    expect(screen.getByText("Drag and drop your schedule")).toBeInTheDocument();
    expect(screen.getByLabelText("Schedule file")).toBeInTheDocument();

    await user.click(google);
    expect(google).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "How to export from Google Calendar" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText("Click Export.")).not.toBeInTheDocument();
    expect(screen.getByText("Drag and drop your schedule")).toBeInTheDocument();
  });

  it("expands provider-specific export instructions and collapses them when the provider changes", async () => {
    const user = userEvent.setup();
    renderUpload();

    await user.click(screen.getByRole("button", { name: "How to export from WSO Factrak" }));
    expect(screen.getByText("Select Your Courses.")).toBeInTheDocument();
    const wsoLink = screen.getByRole("link", { name: /Open WSO Factrak/ });
    expect(wsoLink).toHaveAttribute("href", "https://wso.williams.edu/factrak");
    expect(wsoLink).toHaveAttribute("target", "_blank");

    await user.click(screen.getByRole("button", { name: "Google Calendar, Personal schedule" }));
    expect(screen.queryByText("Select Your Courses.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "How to export from Google Calendar" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    await user.click(screen.getByRole("button", { name: "How to export from Google Calendar" }));
    expect(screen.getByText("Open Google Calendar on your computer.")).toBeInTheDocument();
    expect(screen.getByText("Click the gear icon in the top-right corner.")).toBeInTheDocument();
    expect(screen.getByText("Select Settings.")).toBeInTheDocument();
    expect(screen.getByText("Select Import & export from the left sidebar.")).toBeInTheDocument();
    expect(screen.getByText("Click Export.")).toBeInTheDocument();
    expect(
      screen.getByText("Extract the downloaded ZIP file and upload the desired .ics file."),
    ).toBeInTheDocument();
    const googleLink = screen.getByRole("link", { name: /Open Google Calendar/ });
    expect(googleLink).toHaveAttribute("href", "https://calendar.google.com/");
    expect(googleLink).toHaveAttribute("target", "_blank");
  });

  it("uses the clearer week labels and shows the selected seven-day range", () => {
    renderUpload(icsMeta);

    expect(screen.getByLabelText("Import mode")).toHaveDisplayValue("Choose a week");
    expect(screen.getByRole("option", { name: "Recurring events only" })).toBeInTheDocument();
    expect(screen.getByLabelText("Week starting")).toHaveValue("2026-09-14");
    expect(screen.getByText("Sep 14–20, 2026")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Choose a typical week that represents your schedule. We'll use events from these seven days to determine when you're free.",
      ),
    ).toBeInTheDocument();
  });

  it("formats week ranges that cross a month or year", () => {
    expect(formatWeekRange("2026-09-14")).toBe("Sep 14–20, 2026");
    expect(formatWeekRange("2026-09-28")).toBe("Sep 28 – Oct 4, 2026");
    expect(formatWeekRange("2026-12-28")).toBe("Dec 28, 2026 – Jan 3, 2027");
  });
});
