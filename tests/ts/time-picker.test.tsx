import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { TimePicker } from "../../src/components/TimePicker";
import { TimeFormatProvider, useTimeFormat } from "../../src/context/TimeFormatContext";
import { timePickerOptions } from "../../src/lib/timeOptions";

function FormatSwitch() {
  const { format, setFormat } = useTimeFormat();
  return (
    <button type="button" onClick={() => setFormat(format === "12h" ? "24h" : "12h")}>
      Toggle format
    </button>
  );
}

function Harness({ initial = 9 * 60 }: { initial?: number }) {
  const [minutes, setMinutes] = useState(initial);
  return (
    <TimeFormatProvider>
      <FormatSwitch />
      <TimePicker label="Start time" minutes={minutes} onChange={setMinutes} />
      <p>Stored minutes: {minutes}</p>
    </TimeFormatProvider>
  );
}

describe("time picker options", () => {
  it("lists times in 5-minute increments and keeps an off-grid selection", () => {
    const options = timePickerOptions(9 * 60 + 7);
    expect(options[0]).toBe(0);
    expect(options).toContain(9 * 60);
    expect(options).toContain(9 * 60 + 5);
    expect(options).toContain(9 * 60 + 7);
    expect(options.at(-1)).toBe(23 * 60 + 55);
    expect(options).toHaveLength(24 * 12 + 1);
  });
});

describe("TimePicker", () => {
  it("opens a list, highlights the current time, and selects a 5-minute option", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Choose start time" }));
    const list = screen.getByRole("listbox", { name: "Start time options" });
    const selected = within(list).getByRole("option", { name: "9:00 AM" });
    expect(selected).toHaveAttribute("aria-selected", "true");

    await user.click(within(list).getByRole("option", { name: "10:30 AM" }));
    expect(screen.queryByRole("listbox", { name: "Start time options" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Start time")).toHaveValue("10:30 AM");
    expect(screen.getByText("Stored minutes: 630")).toBeInTheDocument();
  });

  it("still accepts a typed precise time", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByLabelText("Start time");
    await user.clear(input);
    await user.type(input, "2:35 PM");
    await user.tab();

    expect(input).toHaveValue("2:35 PM");
    expect(screen.getByText("Stored minutes: 875")).toBeInTheDocument();
  });

  it("closes on Escape and when clicking outside", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Choose start time" }));
    expect(screen.getByRole("listbox", { name: startListName() })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox", { name: startListName() })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Start time")).toHaveValue("9:00 AM");

    await user.click(screen.getByRole("button", { name: "Choose start time" }));
    await user.click(screen.getByText("Stored minutes: 540"));
    expect(screen.queryByRole("listbox", { name: startListName() })).not.toBeInTheDocument();
  });

  it("supports keyboard selection without changing the stored minutes until Enter", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByLabelText("Start time");
    input.focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");

    expect(screen.queryByRole("listbox", { name: startListName() })).not.toBeInTheDocument();
    expect(input).toHaveValue("9:05 AM");
    expect(screen.getByText("Stored minutes: 545")).toBeInTheDocument();
  });

  it("keeps the same minutes when the display format changes", async () => {
    const user = userEvent.setup();
    render(<Harness initial={14 * 60 + 35} />);

    expect(screen.getByLabelText("Start time")).toHaveValue("2:35 PM");
    await user.click(screen.getByRole("button", { name: "Toggle format" }));
    expect(screen.getByLabelText("Start time")).toHaveValue("14:35");
    expect(screen.getByText("Stored minutes: 875")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Choose start time" }));
    const list = screen.getByRole("listbox", { name: startListName() });
    expect(within(list).getByRole("option", { name: "14:35" })).toHaveAttribute("aria-selected", "true");
    expect(within(list).getByRole("option", { name: "14:30" })).toBeInTheDocument();
  });
});

function startListName() {
  return "Start time options";
}
