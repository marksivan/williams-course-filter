import { useState } from "react";
import { freeTimeFromCommitments, parseScheduleFile } from "../lib/import";
import { formatMinutes, parseTimeInput, toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../types/course";
import { DAY_OPTIONS, DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";
import { WeeklyCalendar } from "./WeeklyCalendar";

interface ScheduleImportProps {
  commitments: ScheduleCommitment[];
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
  onApplyAvailability: (ranges: AvailabilityRange[]) => void;
}

export function ScheduleImport({
  commitments,
  onCommitmentsChange,
  onApplyAvailability,
}: ScheduleImportProps) {
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dayStart, setDayStart] = useState(toTimeInputValue(DEFAULT_DAY_START));
  const [dayEnd, setDayEnd] = useState(toTimeInputValue(DEFAULT_DAY_END));
  const [reviewing, setReviewing] = useState(commitments.length > 0);

  async function onFile(file: File | undefined) {
    if (!file) {
      return;
    }
    setError(null);
    try {
      const contents = await file.text();
      const parsed = parseScheduleFile(file.name, contents, file.type);
      setWarnings(parsed.warnings);
      if (parsed.commitments.length === 0) {
        setError(parsed.warnings[0] ?? "No meetings could be imported.");
        return;
      }
      onCommitmentsChange(parsed.commitments);
      setReviewing(true);
    } catch {
      setError("The schedule file could not be read in the browser.");
    }
  }

  function updateCommitment(id: string, patch: Partial<ScheduleCommitment>) {
    onCommitmentsChange(
      commitments.map((commitment) => (commitment.id === id ? { ...commitment, ...patch } : commitment)),
    );
  }

  function applyImport() {
    const startMinutes = parseTimeInput(dayStart);
    const endMinutes = parseTimeInput(dayEnd);
    if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) {
      setError("Daily hours need a start time earlier than the end time.");
      return;
    }
    const invalid = commitments.find(
      (commitment) => commitment.days.length === 0 || commitment.endMinutes <= commitment.startMinutes,
    );
    if (invalid) {
      setError(`Review ${invalid.title}: choose at least one day and an end time after the start.`);
      return;
    }
    onApplyAvailability(freeTimeFromCommitments(commitments, { startMinutes, endMinutes }));
    setError(null);
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3">
      <h2 className="text-base font-semibold text-slate-900">Import schedule</h2>
      <p className="mt-1 text-sm text-slate-600">ICS or CSV files stay in this browser.</p>
      <label className="mt-2 block text-sm">
        <span className="sr-only">Schedule file</span>
        <input
          type="file"
          accept=".ics,.csv,text/calendar,text/csv"
          className="block w-full text-sm"
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
      </label>

      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {warnings.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-sm text-amber-800">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {reviewing && commitments.length > 0 && (
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Day starts</span>
              <input
                type="time"
                value={dayStart}
                onChange={(event) => setDayStart(event.target.value)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Day ends</span>
              <input
                type="time"
                value={dayEnd}
                onChange={(event) => setDayEnd(event.target.value)}
                className="w-full rounded-md border border-slate-300 px-2 py-1.5"
              />
            </label>
          </div>

          <ul className="space-y-2">
            {commitments.map((commitment) => (
              <li key={commitment.id} className="rounded-md border border-slate-200 p-2">
                <input
                  aria-label="Commitment title"
                  value={commitment.title}
                  onChange={(event) => updateCommitment(commitment.id, { title: event.target.value })}
                  className="mb-2 w-full rounded-md border border-slate-300 px-2 py-1 text-sm"
                />
                <div className="mb-2 flex flex-wrap gap-1">
                  {DAY_OPTIONS.map((day) => {
                    const selected = commitment.days.includes(day.code);
                    return (
                      <button
                        key={day.code}
                        type="button"
                        aria-pressed={selected}
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          selected ? "bg-slate-800 text-white" : "border border-slate-300 text-slate-700"
                        }`}
                        onClick={() =>
                          updateCommitment(commitment.id, {
                            days: selected
                              ? commitment.days.filter((item) => item !== day.code)
                              : ([...commitment.days, day.code] as DayCode[]),
                          })
                        }
                      >
                        {day.short}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    aria-label={`${commitment.title} start`}
                    value={toTimeInputValue(commitment.startMinutes)}
                    onChange={(event) => {
                      const minutes = parseTimeInput(event.target.value);
                      if (minutes !== null) {
                        updateCommitment(commitment.id, { startMinutes: minutes });
                      }
                    }}
                    className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                  />
                  <input
                    type="time"
                    aria-label={`${commitment.title} end`}
                    value={toTimeInputValue(commitment.endMinutes)}
                    onChange={(event) => {
                      const minutes = parseTimeInput(event.target.value);
                      if (minutes !== null) {
                        updateCommitment(commitment.id, { endMinutes: minutes });
                      }
                    }}
                    className="rounded-md border border-slate-300 px-2 py-1 text-sm"
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {formatMinutes(commitment.startMinutes)}–{formatMinutes(commitment.endMinutes)}
                  </span>
                  <button
                    type="button"
                    className="font-medium text-slate-700 hover:underline"
                    onClick={() =>
                      onCommitmentsChange(commitments.filter((item) => item.id !== commitment.id))
                    }
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <WeeklyCalendar
            compact
            commitments={commitments}
            availability={[]}
            courses={[]}
            conflicts={[]}
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyImport}
              className="rounded-md bg-[#4f0083] px-3 py-1.5 text-sm font-medium text-white"
            >
              Apply free time
            </button>
            <button
              type="button"
              onClick={() => {
                onCommitmentsChange([]);
                setReviewing(false);
                setWarnings([]);
              }}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              Clear import
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
