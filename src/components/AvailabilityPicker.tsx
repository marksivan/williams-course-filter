import { useState } from "react";
import { formatMinutes, parseTimeInput, toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode } from "../types/course";
import { DAY_OPTIONS } from "../types/course";

interface AvailabilityPickerProps {
  ranges: AvailabilityRange[];
  onChange: (ranges: AvailabilityRange[]) => void;
}

const DEFAULT_DAYS: DayCode[] = ["M", "T", "W", "R", "F"];

export function AvailabilityPicker({ ranges, onChange }: AvailabilityPickerProps) {
  const [days, setDays] = useState<DayCode[]>([]);
  const [start, setStart] = useState("14:00");
  const [end, setEnd] = useState("17:00");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleDay(day: DayCode) {
    setDays((current) =>
      current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
    );
  }

  function resetForm() {
    setDays([]);
    setStart("14:00");
    setEnd("17:00");
    setEditingId(null);
    setError(null);
  }

  function saveRange() {
    const startMinutes = parseTimeInput(start);
    const endMinutes = parseTimeInput(end);
    if (days.length === 0) {
      setError("Select at least one day.");
      return;
    }
    if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
      setError("Choose an end time after the start time.");
      return;
    }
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
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Availability</h2>
        {ranges.length > 0 && (
          <button
            type="button"
            className="text-sm font-medium text-[#4f0083] hover:underline"
            onClick={() => onChange([])}
          >
            Clear times
          </button>
        )}
      </div>
      <p className="mb-4 text-sm text-slate-600">
        Add the times you can take class. A course matches only when every required meeting fits
        inside these windows.
      </p>

      <fieldset className="mb-3">
        <legend className="mb-2 text-sm font-medium text-slate-700">Days</legend>
        <div className="flex flex-wrap gap-2">
          {DAY_OPTIONS.map((day) => {
            const selected = days.includes(day.code);
            return (
              <button
                key={day.code}
                type="button"
                aria-pressed={selected}
                className={`rounded-full px-3 py-1 text-sm font-medium ${
                  selected
                    ? "bg-[#4f0083] text-white"
                    : "border border-slate-300 bg-white text-slate-700"
                }`}
                onClick={() => toggleDay(day.code)}
              >
                {day.short}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mb-3 grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Start</span>
          <input
            type="time"
            value={start}
            onChange={(event) => setStart(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">End</span>
          <input
            type="time"
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </label>
      </div>

      {error && <p className="mb-3 text-sm text-red-700">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveRange}
          className="rounded-md bg-[#4f0083] px-4 py-2 text-sm font-medium text-white hover:bg-[#3d0066]"
        >
          {editingId ? "Save range" : "Add time range"}
        </button>
        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Cancel edit
          </button>
        )}
      </div>

      {ranges.length === 0 ? (
        <p className="text-sm text-slate-500">No time ranges yet. Results currently ignore meeting times.</p>
      ) : (
        <ul className="space-y-2">
          {ranges.map((range) => (
            <li
              key={range.id}
              className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-sm"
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
