import { useState } from "react";
import { validateAvailabilityDraft } from "../lib/availability";
import { formatMinutes, parseTimeInput, toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode } from "../types/course";
import { DAY_OPTIONS, DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";

interface AvailabilityPickerProps {
  ranges: AvailabilityRange[];
  onChange: (ranges: AvailabilityRange[]) => void;
  embedded?: boolean;
}

const DEFAULT_DAYS: DayCode[] = ["M", "T", "W", "R", "F"];

export function AvailabilityPicker({ ranges, onChange, embedded = false }: AvailabilityPickerProps) {
  const [days, setDays] = useState<DayCode[]>([]);
  const [start, setStart] = useState(toTimeInputValue(DEFAULT_DAY_START));
  const [end, setEnd] = useState(toTimeInputValue(DEFAULT_DAY_END));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    const nextRange: AvailabilityRange = {
      id: editingId ?? crypto.randomUUID(),
      days: DEFAULT_DAYS.filter((day) => days.includes(day)),
      startMinutes,
      endMinutes,
    };
    onChange(
      editingId
        ? ranges.map((range) => (range.id === editingId ? nextRange : range))
        : [...ranges, nextRange],
    );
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
    <section className={embedded ? "" : "rounded-lg border border-slate-200 bg-white p-3"}>
      <div className="mb-2 flex items-center justify-between gap-3">
        {!embedded && <h2 className="text-base font-semibold text-slate-900">Availability</h2>}
        {ranges.length > 0 && (
          <button
            type="button"
            className="ml-auto text-sm font-medium text-[#4f0083] hover:underline"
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
        <legend className="mb-1 text-sm font-medium text-slate-700">Days</legend>
        <div className="flex flex-wrap gap-1.5">
          {DAY_OPTIONS.map((day) => {
            const selected = days.includes(day.code);
            return (
              <button
                key={day.code}
                type="button"
                aria-pressed={selected}
                className={`rounded-full px-2.5 py-1 text-sm font-medium ${
                  selected ? "bg-[#4f0083] text-white" : "border border-slate-300 bg-white text-slate-700"
                }`}
                onClick={() => toggleDay(day.code)}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Start</span>
          <input
            type="time"
            value={start}
            onChange={(event) => {
              setStart(event.target.value);
              setError(null);
            }}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">End</span>
          <input
            type="time"
            value={end}
            onChange={(event) => {
              setEnd(event.target.value);
              setError(null);
            }}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5"
          />
        </label>
      </div>

      {error && (
        <p className="mb-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveRange}
          className="rounded-md bg-[#4f0083] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#3d0066]"
        >
          {editingId ? "Save range" : "Add time range"}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            Cancel edit
          </button>
        )}
      </div>

      {ranges.length === 0 ? (
        <p className="text-sm text-slate-500">No times selected. Results show available offerings.</p>
      ) : (
        <ul className="space-y-1.5">
          {ranges.map((range) => (
            <li
              key={range.id}
              className="flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2 py-1.5 text-sm"
            >
              <span>
                {range.days.map((day) => DAY_OPTIONS.find((item) => item.code === day)?.short).join(", ")}
                {": "}
                {formatMinutes(range.startMinutes)}–{formatMinutes(range.endMinutes)}
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className="font-medium text-[#4f0083] hover:underline"
                  onClick={() => editRange(range)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="font-medium text-slate-600 hover:underline"
                  onClick={() => onChange(ranges.filter((item) => item.id !== range.id))}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
