import { useRef, useState } from "react";
import { freeTimeFromCommitments, parseScheduleFile } from "../lib/import";
import { parseTimeInput, toTimeInputValue } from "../lib/time";
import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../types/course";
import { DAY_OPTIONS, DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";

interface ScheduleImportProps {
  commitments: ScheduleCommitment[];
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
  onApplyAvailability: (ranges: AvailabilityRange[]) => void;
  onClearImport: () => void;
}

interface SelectedFile {
  name: string;
  size: number;
}

function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }
  return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`;
}

export function ScheduleImport({
  commitments,
  onCommitmentsChange,
  onApplyAvailability,
  onClearImport,
}: ScheduleImportProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dayStart, setDayStart] = useState(toTimeInputValue(DEFAULT_DAY_START));
  const [dayEnd, setDayEnd] = useState(toTimeInputValue(DEFAULT_DAY_END));

  async function readFile(nextFile: File) {
    setLoading(true);
    setError(null);
    setWarnings([]);
    setApplied(false);
    setFile({ name: nextFile.name, size: nextFile.size });
    try {
      const contents = await nextFile.text();
      const parsed = parseScheduleFile(nextFile.name, contents, nextFile.type);
      setWarnings(parsed.warnings);
      if (parsed.commitments.length === 0) {
        onCommitmentsChange([]);
        setError(parsed.warnings[0] ?? "No meetings could be imported.");
        return;
      }
      onCommitmentsChange(parsed.commitments);
    } catch {
      onCommitmentsChange([]);
      setError("The schedule file could not be read in the browser.");
    } finally {
      setLoading(false);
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
    setApplied(true);
  }

  function clearImport() {
    setFile(null);
    setWarnings([]);
    setError(null);
    setApplied(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onClearImport();
  }

  return (
    <div>
      <p className="mb-2 text-sm text-slate-600">
        Export your current classes as ICS or CSV, then review the meetings before applying free time.
      </p>

      <div
        className={`rounded-lg border border-dashed px-3 py-5 text-center ${
          dragging ? "border-[#4f0083] bg-purple-50" : "border-slate-300 bg-slate-50"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const dropped = event.dataTransfer.files[0];
          if (dropped) {
            void readFile(dropped);
          }
        }}
      >
        <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-purple-100 text-[#4f0083]">
          <UploadIcon />
        </div>
        <p className="text-sm font-medium text-slate-900">Drag and drop your schedule</p>
        <p className="mt-1 text-sm text-slate-600">ICS or CSV files</p>
        <button
          type="button"
          className="mt-3 rounded-md bg-[#4f0083] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#3d0066]"
          onClick={() => inputRef.current?.click()}
        >
          Browse files
        </button>
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          aria-label="Schedule file"
          onChange={(event) => {
            const selected = event.target.files?.[0];
            if (selected) {
              void readFile(selected);
            }
          }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <a
          href={`${import.meta.env.BASE_URL}sample-schedule.csv`}
          download="sample-schedule.csv"
          className="font-medium text-[#4f0083] hover:underline"
        >
          Download sample CSV
        </a>
        <span className="text-slate-500">Processed on this device</span>
      </div>

      {loading && (
        <p className="mt-2 text-sm text-slate-600" role="status">
          Reading schedule…
        </p>
      )}
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {file && commitments.length > 0 && (
        <p className="mt-2 text-sm text-emerald-800" role="status">
          {file.name} ({formatFileSize(file.size)}) · {commitments.length}{" "}
          {commitments.length === 1 ? "commitment" : "commitments"} extracted
        </p>
      )}
      {warnings.length > 0 && commitments.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-sm text-amber-800">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {commitments.length > 0 && (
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
                <div className="mt-1 text-right">
                  <button
                    type="button"
                    className="text-xs font-medium text-slate-700 hover:underline"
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

          {applied && <p className="text-sm text-emerald-800">Schedule applied to your availability.</p>}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyImport}
              className="rounded-md bg-[#4f0083] px-3 py-1.5 text-sm font-medium text-white"
            >
              Apply schedule
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              Replace file
            </button>
            <button
              type="button"
              onClick={clearImport}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              Clear import
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 16V7" strokeLinecap="round" />
      <path d="m8.5 10.5 3.5-3.5 3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 17.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1.5" strokeLinecap="round" />
    </svg>
  );
}
