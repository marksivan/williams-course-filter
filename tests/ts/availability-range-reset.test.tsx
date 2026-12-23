import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../src/App";
import { TimeFormatProvider } from "../../src/context/TimeFormatContext";
import { course, meeting } from "./helpers";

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
      courseCount: 2,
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

async function addMondayRange(user: ReturnType<typeof userEvent.setup>) {
  const twentyFourHour = screen.getAllByRole("button", { name: "24h" })[0].getAttribute("aria-pressed") === "true";
  await user.click(screen.getAllByRole("button", { name: "Choose start time" })[0]);
  await user.click(screen.getByRole("option", { name: twentyFourHour ? "10:00" : "10:00 AM" }));
  await user.click(screen.getAllByRole("button", { name: "Choose end time" })[0]);
  await user.click(screen.getByRole("option", { name: twentyFourHour ? "14:00" : "2:00 PM" }));
  await user.click(screen.getAllByRole("button", { name: "Mon" })[0]);
  await user.click(screen.getAllByRole("button", { name: "Add time range" })[0]);
}

describe("availability range reset", () => {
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
          return jsonResponse({
            updatedAt: "2026-12-20T05:55:30Z",
            term: terms.terms[0],
            courses: [
              course({
                id: "fit",
                subject: "CSCI",
                number: "134",
                title: "CSCI 134",
                requirements: { ws: false, dpe: true, qfr: false },
                meetings: [meeting({ days: ["M"], startMinutes: 10 * 60, endMinutes: 11 * 60 })],
              }),
              course({
                id: "miss",
                subject: "MATH",
                number: "140",
                title: "MATH 140",
                meetings: [meeting({ days: ["M"], startMinutes: 8 * 60, endMinutes: 9 * 60 })],
              }),
            ],
          });
        }
        if (url.includes("2026-winter.json")) {
          return jsonResponse({
            updatedAt: "2026-12-20T05:55:30Z",
            term: terms.terms[1],
            courses: [
              course({
                id: "winter",
                subject: "AFR",
                number: "100",
                title: "AFR 100",
                meetings: [meeting({ days: ["M"], startMinutes: 10 * 60, endMinutes: 11 * 60 })],
              }),
            ],
          });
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

  it("clears every time range, updates results, and restores them with undo", async () => {
    const user = userEvent.setup();
    renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });

    expect(screen.queryByRole("button", { name: "Clear all time ranges" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Time ranges/)).not.toBeInTheDocument();

    await addMondayRange(user);

    expect(screen.getAllByText("Time ranges (1)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Filtering by 1 availability window.").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Edit" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: "Remove" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("tooltip", { hidden: true })[0]).toHaveTextContent("Clear all time ranges");
    expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    expect(screen.queryByText("MATH 140")).not.toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Clear all time ranges" })[0]);

    expect(screen.queryByText(/Time ranges/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear all time ranges" })).not.toBeInTheDocument();
    expect(screen.getAllByText("All time ranges cleared").length).toBeGreaterThan(0);
    expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    expect(screen.getByText("MATH 140")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Undo" })[0]);

    expect(screen.getAllByText("Mon: 10 AM–2 PM").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Time ranges (1)").length).toBeGreaterThan(0);
    expect(screen.queryByText("All time ranges cleared")).not.toBeInTheDocument();
    expect(screen.queryByText("MATH 140")).not.toBeInTheDocument();
  });

  it("keeps cleared ranges gone after a semester switch and refresh, and preserves other state", async () => {
    const user = userEvent.setup();
    const view = renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole("button", { name: "24h" })[0]);
    await addMondayRange(user);
    await user.click(screen.getAllByRole("button", { name: "Search departments" })[0]);
    await user.click(screen.getAllByRole("option", { name: /CSCI/ })[0]);
    await user.click(screen.getAllByRole("button", { name: "Division III" })[0]);
    await user.click(screen.getAllByRole("button", { name: "DPE" })[0]);
    await user.click(screen.getAllByRole("button", { name: "Save course" })[0]);

    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    await user.upload(
      screen.getAllByLabelText("Schedule file")[0],
      new File(["title,days,start,end\nCSCI 134,M,10:00 AM,10:50 AM"], "schedule.csv", {
        type: "text/csv",
      }),
    );
    expect(await screen.findAllByDisplayValue("CSCI 134")).not.toHaveLength(0);
    await user.click(screen.getAllByRole("tab", { name: "Enter manually" })[0]);

    await user.click(screen.getAllByRole("button", { name: "Clear all time ranges" })[0]);
    expect(screen.queryByText("Mon: 10:00–14:00")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Division III" })[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button", { name: "DPE" })[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("button", { name: "24h" })[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("1 selected").length).toBeGreaterThan(0);

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-winter");
    await waitFor(() => {
      expect(screen.getAllByLabelText("Semester")[0]).toHaveValue("2026-winter");
      expect(screen.queryByText("Loading courses…")).not.toBeInTheDocument();
    });
    expect(screen.queryByText(/Time ranges/)).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Semester")[0]).toHaveValue("2026-winter");
    expect(screen.getAllByRole("button", { name: "24h" })[0]).toHaveAttribute("aria-pressed", "true");

    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Saved Courses/ }));
    expect(screen.getByText(/1 saved course/)).toBeInTheDocument();

    view.unmount();
    renderApp();
    await waitForCourses();
    await user.selectOptions(screen.getAllByLabelText("Semester")[0], "2026-fall");
    await waitFor(() => {
      expect(screen.getByText("CSCI 134")).toBeInTheDocument();
    });
    expect(screen.queryByText(/Time ranges/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "24h" })[0]).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getAllByRole("tab", { name: "Import schedule" })[0]);
    expect(screen.getAllByDisplayValue("CSCI 134").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: /Saved Courses/ }));
    expect(screen.getByText(/1 saved course/)).toBeInTheDocument();
  });
});
