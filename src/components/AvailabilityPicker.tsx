import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTimeFormat } from "../context/TimeFormatContext";
import { validateAvailabilityDraft } from "../lib/availability";
import { availabilityCovers, consolidateAvailability } from "../lib/availabilityRanges";
import type { AvailabilityDraft } from "../lib/availabilityStorage";
import { toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode } from "../types/course";
import { DAY_OPTIONS } from "../types/course";
import { TimePicker } from "./TimePicker";

interface AvailabilityPickerProps {
  ranges: AvailabilityRange[];
  draft: AvailabilityDraft;
  onDraftChange: (draft: AvailabilityDraft) => void;
  onChange: (ranges: AvailabilityRange[]) => void;
  onClear: () => void;
  embedded?: boolean;
}

const DEFAULT_DAYS: DayCode[] = ["M", "T", "W", "R", "F"];
const QUICK_SELECTIONS: { label: string; days: DayCode[] }[] = [
  { label: "All weekdays", days: ["M", "T", "W", "R", "F"] },
  { label: "MWF", days: ["M", "W", "F"] },
  { label: "Tue/Thu", days: ["T", "R"] },
];

export function AvailabilityPicker({
  ranges,
  draft,
  onDraftChange,
  onChange,
  onClear,
  embedded = false,
}: AvailabilityPickerProps) {
  const { formatClock } = useTimeFormat();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clearedRanges, setClearedRanges] = useState<AvailabilityRange[] | null>(null);
  const displayed = consolidateAvailability(ranges);
  const windowCount = displayed.length;
  const windowLabel = windowCount === 1 ? "availability window" : "availability windows";

  function toggleDay(day: DayCode) {
    onDraftChange({
      ...draft,
      days: draft.days.includes(day) ? draft.days.filter((item) => item !== day) : [...draft.days, day],
    });
    setError(null);
  }

  function saveRange() {
    const validationError = validateAvailabilityDraft(
      draft.days,
      toTimeInputValue(draft.startMinutes),
      toTimeInputValue(draft.endMinutes),
    );
    if (validationError) {
      setError(validationError);
      return;
    }
    const selectedDays = DEFAULT_DAYS.filter((day) => draft.days.includes(day));
    const others = editingId ? ranges.filter((range) => range.id !== editingId) : ranges;
    if (availabilityCovers(others, selectedDays, draft.startMinutes, draft.endMinutes)) {
      setError("That time range is already included.");
      return;
    }
    const nextRange: AvailabilityRange = {
      id: editingId ?? crypto.randomUUID(),
      days: selectedDays,
      startMinutes: draft.startMinutes,
      endMinutes: draft.endMinutes,
    };
    onChange(consolidateAvailability(editingId ? [...others, nextRange] : [...ranges, nextRange]));
    setEditingId(null);
    setError(null);
    setClearedRanges(null);
  }

  function editRange(range: AvailabilityRange) {
    setEditingId(range.id);
    onDraftChange({
      days: range.days,
      startMinutes: range.startMinutes,
      endMinutes: range.endMinutes,
    });
    setError(null);
  }

  return (
    <section className={embedded ? "" : "rounded-2xl border border-line bg-card p-4"}>
      {!embedded && (
        <div className="mb-3">
          <h2 className="text-base font-semibold text-ink">Availability</h2>
        </div>
      )}

      <fieldset className="mb-2">
        <legend className="mb-2 text-sm font-medium text-ink">Days</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {DAY_OPTIONS.map((day) => {
            const selected = draft.days.includes(day.code);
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
              onDraftChange({ ...draft, days: selection.days });
              setError(null);
            }}
          >
            {selection.label}
          </button>
        ))}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2">
        <TimePicker
          label="Start time"
          minutes={draft.startMinutes}
          onChange={(startMinutes) => {
            onDraftChange({ ...draft, startMinutes });
            setError(null);
          }}
        />
        <TimePicker
          label="End time"
          minutes={draft.endMinutes}
          onChange={(endMinutes) => {
            onDraftChange({ ...draft, endMinutes });
            setError(null);
          }}
        />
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
            onClick={() => {
              setEditingId(null);
              setError(null);
            }}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-page"
          >
            Cancel edit
          </button>
        )}
      </div>

      {clearedRanges && (
        <div
          className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-line bg-page px-2.5 py-1.5 text-sm text-ink"
          role="status"
        >
          <span>All time ranges cleared</span>
          <button
            type="button"
            className="font-medium text-williams-text hover:text-williams-secondary"
            onClick={() => {
              onChange(clearedRanges);
              setClearedRanges(null);
            }}
          >
            Undo
          </button>
        </div>
      )}

      {displayed.length === 0 ? (
        <p className="text-sm text-muted">No times selected. Results show available offerings.</p>
      ) : (
        <>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-ink">Time ranges ({windowCount})</h3>
            <span className="group relative">
              <button
                type="button"
                aria-label="Clear all time ranges"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line text-williams-text hover:border-williams-secondary hover:bg-williams-light hover:text-williams-secondary"
                onClick={() => {
                  setClearedRanges(ranges);
                  onClear();
                  setEditingId(null);
                  setError(null);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none absolute right-full top-1/2 z-10 mr-1.5 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-line bg-card px-2 py-1 text-xs text-ink shadow-sm group-hover:block group-focus-within:block"
              >
                Clear all time ranges
              </span>
            </span>
          </div>
          <p className="mb-2 text-sm text-muted">
            Filtering by {windowCount} {windowLabel}.
          </p>
          <ul className="space-y-1.5">
            {displayed.map((range) => (
              <li
                key={range.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-line bg-page px-2.5 py-1.5 text-sm"
              >
                <span className="min-w-0 flex-1 text-ink">
                  <span className="block break-words">
                    {range.days.map((day) => DAY_OPTIONS.find((item) => item.code === day)?.short).join(", ")}
                  </span>
                  <span className="block break-words">
                    {formatClock(range.startMinutes)}–{formatClock(range.endMinutes)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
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
                    onClick={() => {
                      onChange(displayed.filter((item) => item.id !== range.id));
                      setClearedRanges(null);
                    }}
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
