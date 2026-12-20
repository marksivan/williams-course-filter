import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App";
import { TimeFormatProvider } from "../../src/context/TimeFormatContext";
import { findMatches } from "../../src/lib/matching";
import { formatClock, parseDisplayTime } from "../../src/lib/timeFormat";
import { EMPTY_FILTERS } from "../../src/types/course";
import { course, meeting, range } from "./helpers";

const terms = {
  updatedAt: "2026-12-20T05:55:30Z",
  catalogYear: "2026-27",
  terms: [
    {
      id: "2026-fall",
      strm: "1271",
      label: "Fall 2026",
      academicYear: "2026-27",
      semester: "fall",
      file: "2026-fall.json",
      updatedAt: "2026-12-20T05:55:30Z",
      courseCount: 1,
    },
    {
      id: "2026-winter",
      strm: "1272",
      label: "Winter Study 2027",
      academicYear: "2026-27",
      semester: "winter",
      file: "2026-winter.json",
      updatedAt: "2026-12-20T05:55:30Z",
      courseCount: 1,
    },
  ],
};

function dataset(termId: string, subject: string, number: string) {
  return {
    updatedAt: "2026-12-20T05:55:30Z",
    term: terms.terms.find((term) => term.id === termId),
    courses: [
      course({
        id: `${termId}-course`,
        subject,
        number,
        title: `${subject} ${number}`,
        meetings: [meeting({ days: ["M"], startMinutes: 10 * 60, endMinutes: 11 * 60 })],
      }),
    ],
  };
}

function jsonResponse(body: unknown) {
  return {
    ok: true,
    json: async () => body,
  };
}

function renderApp() {
  return render(
    <TimeFormatProvider>
      <App />
    </TimeFormatProvider>,
  );
}

async function waitForCourses() {
  await waitFor(() => {
    expect(screen.getAllByRole("option", { name: "Fall 2026" }).length).toBeGreaterThan(0);
  });
  await waitFor(() => {
    expect(screen.queryByText("Loading courses…")).not.toBeInTheDocument();
  });
}

describe("availability persistence", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("terms.json")) {
          return jsonResponse(terms);
        }
        if (url.includes("2026-fall.json")) {
          return jsonResponse(dataset("2026-fall", "CSCI", "134"));
        }
        if (url.includes("2026-winter.json")) {
          return jsonResponse(dataset("2026-winter", "AFR", "100"));
        }
        return { ok: false, json: async () => ({}) };
      }),
    );
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("keeps availability across semester, filter, navigation, and refresh", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();

    await user.click(screen.getAllByRole("button", { name: "Choose start time" })[0]);
    await user.click(screen.getByRole("option", { name: "10:00 AM" }));
    await user.click(screen.getAllByRole("button", { name: "Choose end time" })[0]);
    await user.click(screen.getByRole("option", { name: "2:00 PM" }));
    await user.click(screen.getAllByRole("button", { name: "Mon" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Add time range" })[0]);

    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Start time")[0]).toHaveValue("10:00 AM");
    expect(screen.getAllByLabelText("End time")[0]).toHaveValue("2:00 PM");
    expect(screen.getAllByRole("button", { name: "Mon" })[0]).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getAllByRole("button", { name: "Division I" })[0]);
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "DPE" })[0]);
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "Search departments" })[0]);
    await user.click(screen.getAllByRole("option", { name: /CSCI/ })[0]);
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText("Sort by"), "title");
    await user.selectOptions(screen.getByLabelText("Offerings per page"), "50");
    await user.click(screen.getByRole("button", { name: "Calendar view" }));
    await user.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Saved Courses/ }));
    await user.click(screen.getByRole("button", { name: "Find Courses" }));
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.click(screen.getAllByRole("tab", { name: "Enter manually" })[0]);
    expect(screen.getAllByLabelText("Start time")[0]).toHaveValue("10:00 AM");
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);

    view.unmount();
    renderApp();
    await waitForCourses();
    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText("Start time")[0]).toHaveValue("10:00 AM");
  });

  it("keeps imported commitments on the semester they were imported for", async () => {
    const user = userEvent.setup();
    renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    const file = new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "schedule.csv", {
      type: "text/csv",
    });
    await user.upload(screen.getAllByLabelText("Schedule file")[0], file);
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    expect(screen.getAllByText(/schedule\.csv/).length).toBeGreaterThan(0);
    await user.click(screen.getAllByRole("button", { name: "Apply schedule" })[0]);
    expect(screen.getAllByText(/Filtering by/).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.queryByDisplayValue("CSCI 134")).not.toBeInTheDocument();
    expect(screen.queryByText(/Filtering by/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Use previously imported schedule" }).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getAllByText(/Filtering by/).length).toBeGreaterThan(0);
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await waitFor(() => {
      expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText(/schedule\.csv/).length).toBeGreaterThan(0);
  });

  it("restores an imported schedule after refresh, filters, views, and time format changes", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "fall-schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    await user.click(screen.getAllByRole("button", { name: "Apply schedule" })[0]);

    await user.click(screen.getAllByRole("button", { name: "Division I" })[0]);
    await user.click(screen.getByRole("button", { name: "Calendar view" }));
    await user.click(screen.getByRole("button", { name: "List view" }));
    const toggle = screen.getAllByRole("group", { name: "12h / 24h" })[0];
    await user.click(within(toggle).getByRole("button", { name: "24h" }));
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/fall-schedule\.csv/).length).toBeGreaterThan(0);

    view.unmount();
    renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getAllByText(/Filtering by/).length).toBeGreaterThan(0);
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/fall-schedule\.csv/).length).toBeGreaterThan(0);
  });

  it("reuses a previous schedule as availability constraints in another semester", async () => {
    const user = userEvent.setup();
    renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Use previously imported schedule" })[0]);
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    expect(
      screen.getAllByText(/availability constraints from Fall 2026/).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/do not mean you are enrolled/).length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "Apply schedule" })[0]);
    expect(screen.getAllByText(/Filtering by/).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(screen.getAllByText("Constraint").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "List view" }));
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.queryByText(/do not mean you are enrolled/)).not.toBeInTheDocument();
  });

  it("clears an imported schedule without removing a reused copy", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    await user.click(screen.getAllByRole("button", { name: "Apply schedule" })[0]);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Use previously imported schedule" })[0]);
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getAllByText(/Filtering by/).length).toBeGreaterThan(0);
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Clear import" })[0]);
    expect(screen.queryByDisplayValue("CSCI 134")).not.toBeInTheDocument();
    expect(screen.queryByText(/Filtering by/)).not.toBeInTheDocument();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/do not mean you are enrolled/).length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole("button", { name: "Clear import" })[0]);
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.queryByDisplayValue("CSCI 134")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use previously imported schedule" })).not.toBeInTheDocument();

    view.unmount();
    renderApp();
    await waitForCourses();
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.queryByDisplayValue("CSCI 134")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use previously imported schedule" })).not.toBeInTheDocument();
  });

  it("keeps a reused schedule filename after the origin semester is replaced", async () => {
    const user = userEvent.setup();
    renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(["title,days,start,end\nCSCI 134,MWF,10:00 AM,10:50 AM"], "sample-schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Use previously imported schedule" })[0]);
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    expect(screen.getAllByText(/sample-schedule\.csv/).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(
        [
          `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:STAT 201
DTSTART:20260908T131000
DTEND:20260908T142500
RRULE:FREQ=WEEKLY;BYDAY=TU,TH
END:VEVENT
END:VCALENDAR`,
        ],
        "factrak-schedule.ics",
        { type: "text/calendar" },
      ),
    );
    expect(await screen.findAllByDisplayValue("STAT 201")).not.toHaveLength(0);
    expect(screen.getAllByText(/factrak-schedule\.ics/).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getByText("AFR 100")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/sample-schedule\.csv/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/factrak-schedule\.ics/)).not.toBeInTheDocument();
  });

  it("persists an imported ICS schedule with its filename", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
SUMMARY:CSCI 134
DTSTART:20260907T100000
DTEND:20260907T105000
RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR
END:VEVENT
END:VCALENDAR`;
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File([ics], "factrak.ics", { type: "text/calendar" }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    expect(screen.getAllByText(/factrak\.ics/).length).toBeGreaterThan(0);

    view.unmount();
    renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/factrak\.ics/).length).toBeGreaterThan(0);
  });
});

describe("time format", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("terms.json")) {
          return jsonResponse(terms);
        }
        if (url.includes("2026-fall.json")) {
          return jsonResponse(dataset("2026-fall", "CSCI", "134"));
        }
        if (url.includes("2026-winter.json")) {
          return jsonResponse(dataset("2026-winter", "AFR", "100"));
        }
        return { ok: false, json: async () => ({}) };
      }),
    );
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("changes only the displayed clock text", () => {
    expect(formatClock(14 * 60 + 35, "12h")).toBe("2:35 PM");
    expect(formatClock(14 * 60 + 35, "24h")).toBe("14:35");
    expect(parseDisplayTime("2:35 PM", "12h")).toBe(14 * 60 + 35);
    expect(parseDisplayTime("14:35", "24h")).toBe(14 * 60 + 35);
  });

  it("does not change course matching when the display format changes", () => {
    const courses = [
      course({
        id: "fit",
        subject: "CSCI",
        number: "136",
        meetings: [meeting({ days: ["M"], startMinutes: 14 * 60 + 35, endMinutes: 15 * 60 + 50 })],
      }),
    ];
    const availability = [range("mw", ["M"], 14 * 60, 16 * 60)];
    const before = findMatches(courses, availability, EMPTY_FILTERS);
    expect(formatClock(before[0].course.meetings[0].startMinutes!, "24h")).toBe("14:35");
    const after = findMatches(courses, availability, EMPTY_FILTERS);
    expect(after.map((result) => result.status)).toEqual(before.map((result) => result.status));
    expect(after[0].course.meetings[0].startMinutes).toBe(14 * 60 + 35);
  });

  it("switches course meeting times between 12-hour and 24-hour labels", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    expect(screen.getByText("Mon · 10 AM–11 AM")).toBeInTheDocument();

    const toggle = screen.getAllByRole("group", { name: "12h / 24h" })[0];
    await user.click(within(toggle).getByRole("button", { name: "24h" }));
    expect(screen.getByText("Mon · 10:00–11:00")).toBeInTheDocument();
    expect(screen.queryByText("Mon · 10 AM–11 AM")).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Start time")[0]).toHaveValue("09:00");

    view.unmount();
    renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    expect(screen.getByText("Mon · 10:00–11:00")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Start time")[0]).toHaveValue("09:00");
  });
});
