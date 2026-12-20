import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { validateAvailabilityDraft } from "../lib/availability";
import { availabilityCovers, consolidateAvailability } from "../lib/availabilityRanges";
import { formatClock } from "../lib/format";
import { parseTimeInput, toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode } from "../types/course";
import { DAY_OPTIONS, DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";

interface AvailabilityPickerProps {
  ranges: AvailabilityRange[];
  onChange: (ranges: AvailabilityRange[]) => void;
  embedded?: boolean;
}

const DEFAULT_DAYS: DayCode[] = ["M", "T", "W", "R", "F"];
const QUICK_SELECTIONS: { label: string; days: DayCode[] }[] = [
  { label: "All weekdays", days: ["M", "T", "W", "R", "F"] },
  { label: "MWF", days: ["M", "W", "F"] },
  { label: "Tue/Thu", days: ["T", "R"] },
];

export function AvailabilityPicker({ ranges, onChange, embedded = false }: AvailabilityPickerProps) {
  const [days, setDays] = useState<DayCode[]>([]);
  const [start, setStart] = useState(toTimeInputValue(DEFAULT_DAY_START));
  const [end, setEnd] = useState(toTimeInputValue(DEFAULT_DAY_END));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const displayed = consolidateAvailability(ranges);

  function toggleDay(day: DayCode) {
    setDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    );
    setError(null);
  }

  function resetForm() {
    setDays([]);
    setStart(toTimeInputValue(DEFAULT_DAY_START));
    setEnd(toTimeInputValue(DEFAULT_DAY_END));
    setEditingId(null);
    setError(null);
  }

  function saveRange() {
    const validationError = validateAvailabilityDraft(days, start, end);
    if (validationError) {
      setError(validationError);
      return;
    }
    const startMinutes = parseTimeInput(start)!;
    const endMinutes = parseTimeInput(end)!;
    const selectedDays = DEFAULT_DAYS.filter((day) => days.includes(day));
    const others = editingId ? ranges.filter((range) => range.id !== editingId) : ranges;
    if (availabilityCovers(others, selectedDays, startMinutes, endMinutes)) {
      setError("That time range is already included.");
      return;
    }
    const nextRange: AvailabilityRange = {
      id: editingId ?? crypto.randomUUID(),
      days: selectedDays,
      startMinutes,
      endMinutes,
    };
    onChange(consolidateAvailability(editingId ? [...others, nextRange] : [...ranges, nextRange]));
    resetForm();
  }

  function editRange(range: AvailabilityRange) {
    setEditingId(range.id);
    setDays(range.days);
    setStart(toTimeInputValue(range.startMinutes));
    setEnd(toTimeInputValue(range.endMinutes));
    setError(null);
  }

  return (
    <section className={embedded ? "" : "rounded-2xl border border-line bg-card p-4"}>
      <div className="mb-3 flex items-center justify-between gap-3">
        {!embedded && <h2 className="text-base font-semibold text-ink">Availability</h2>}
        {displayed.length > 0 && (
          <button
            type="button"
            className="ml-auto text-sm font-medium text-williams-text hover:text-williams-secondary"
            onClick={() => {
              onChange([]);
              resetForm();
            }}
          >
            Clear times
          </button>
        )}
      </div>

      <fieldset className="mb-2">
        <legend className="mb-2 text-sm font-medium text-ink">Days</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {DAY_OPTIONS.map((day) => {
            const selected = days.includes(day.code);
            return (
              <button
                key={day.code}
                type="button"
                aria-pressed={selected}
                className={`rounded-full border px-1 py-1.5 text-sm font-medium ${
                  selected
                    ? "border-williams bg-williams-light text-williams-text"
                    : "border-line bg-card text-muted hover:border-williams-secondary hover:text-ink"
                }`}
                onClick={() => toggleDay(day.code)}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {QUICK_SELECTIONS.map((selection) => (
          <button
            key={selection.label}
            type="button"
            className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted hover:border-williams-secondary hover:text-ink"
            onClick={() => {
              setDays(selection.days);
              setError(null);
            }}
          >
            {selection.label}
          </button>
        ))}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink">Start time</span>
          <input
            type="time"
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setError(null);
            }}
            className="w-full rounded-lg border border-line bg-card px-2 py-1.5 text-ink"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-ink">End time</span>
          <input
            type="time"
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setError(null);
            }}
            className="w-full rounded-lg border border-line bg-card px-2 py-1.5 text-ink"
          />
        </label>
      </div>

      {error && (
        <p className="mb-2 text-sm text-closed" role="alert">
          {error}
        </p>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveRange}
          className="inline-flex items-center gap-1.5 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {editingId ? "Save range" : "Add time range"}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-page"
          >
            Cancel edit
          </button>
        )}
      </div>

      {displayed.length === 0 ? (
        <p className="text-sm text-muted">No times selected. Results show available offerings.</p>
      ) : (
        <>
          <p className="mb-2 text-sm text-muted">
            Filtering by{" "}
            {displayed
              .map(
                (range) =>
                  `${range.days.map((day) => DAY_OPTIONS.find((item) => item.code === day)?.short).join(", ")} ${formatClock(range.startMinutes)}–${formatClock(range.endMinutes)}`,
              )
              .join("; ")}
            .
          </p>
          <ul className="space-y-1.5">
            {displayed.map((range) => (
              <li
                key={range.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-line bg-page px-2.5 py-1.5 text-sm"
              >
                <span className="text-ink">
                  {range.days.map((day) => DAY_OPTIONS.find((item) => item.code === day)?.short).join(", ")}
                  {": "}
                  {formatClock(range.startMinutes)}–{formatClock(range.endMinutes)}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Edit"
                    className="rounded-md p-1 text-williams-text hover:bg-card"
                    onClick={() => editRange(range)}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove"
                    className="rounded-md p-1 text-muted hover:bg-card hover:text-ink"
                    onClick={() => onChange(displayed.filter((item) => item.id !== range.id))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
