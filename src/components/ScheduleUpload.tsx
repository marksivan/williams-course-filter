import { ChevronDown, ExternalLink, Shield, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ImportedScheduleMeta, PreviousImportedSchedule } from "../hooks/useAvailability";
import {
  freeTimeFromCommitments,
  ICS_IMPORT_MODES,
  parseScheduleFile,
  suggestReferenceWeekStart,
  type IcsImportMode,
  type IcsImportOptions,
} from "../lib/import";
import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../types/course";
import { DAY_OPTIONS, DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";
import { TimeField } from "./TimeField";

interface ScheduleUploadProps {
  commitments: ScheduleCommitment[];
  importMeta: ImportedScheduleMeta | null;
  reusableSchedule: PreviousImportedSchedule | null;
  originTermLabel?: string;
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
  onSaveImport: (input: {
    filename: string;
    source: "ics" | "csv";
    commitments: ScheduleCommitment[];
    importMode?: IcsImportMode;
    referenceWeekStart?: string;
    excludeOneTime?: boolean;
    icsContents?: string;
  }) => void;
  onImportHoursChange: (dayStartMinutes: number, dayEndMinutes: number) => void;
  onImportOptionsChange: (options: IcsImportOptions) => void;
  onReuseSchedule: () => void;
  onApplyAvailability: (ranges: AvailabilityRange[]) => void;
  onClearImport: () => void;
}

interface SelectedFile {
  name: string;
  size: number;
}

const WSO_FACTRAK_URL = "https://wso.williams.edu/factrak";

function formatFileSize(size: number): string {
  if (size < 1024) {
    return `${size} B`;
  }
  return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`;
}

export function ScheduleUpload({
  commitments,
  importMeta,
  reusableSchedule,
  originTermLabel,
  onCommitmentsChange,
  onSaveImport,
  onImportHoursChange,
  onImportOptionsChange,
  onReuseSchedule,
  onApplyAvailability,
  onClearImport,
}: ScheduleUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [dayStart, setDayStart] = useState(importMeta?.dayStartMinutes ?? DEFAULT_DAY_START);
  const [dayEnd, setDayEnd] = useState(importMeta?.dayEndMinutes ?? DEFAULT_DAY_END);
  const previousScheduleId = useRef(importMeta?.scheduleId);

  useEffect(() => {
    setDayStart(importMeta?.dayStartMinutes ?? DEFAULT_DAY_START);
    setDayEnd(importMeta?.dayEndMinutes ?? DEFAULT_DAY_END);
    setApplied(false);
    setFile((current) =>
      current && importMeta && current.name === importMeta.filename ? current : null,
    );
    if (previousScheduleId.current && previousScheduleId.current !== importMeta?.scheduleId) {
      setWarnings([]);
      setError(null);
    }
    previousScheduleId.current = importMeta?.scheduleId;
  }, [importMeta?.scheduleId, importMeta?.filename, importMeta?.dayStartMinutes, importMeta?.dayEndMinutes]);

  async function readFile(nextFile: File) {
    setLoading(true);
    setError(null);
    setWarnings([]);
    setApplied(false);
    setFile({ name: nextFile.name, size: nextFile.size });
    try {
      const contents = await nextFile.text();
      const csv = nextFile.name.toLowerCase().endsWith(".csv");
      if (csv) {
        const parsed = parseScheduleFile(nextFile.name, contents, nextFile.type);
        setWarnings(parsed.warnings);
        if (parsed.commitments.length === 0) {
          setError(parsed.warnings[0] ?? "No meetings could be imported.");
          return;
        }
        onSaveImport({
          filename: nextFile.name,
          source: "csv",
          commitments: parsed.commitments,
        });
        return;
      }
      const referenceWeekStart = suggestReferenceWeekStart(contents);
      const options: IcsImportOptions = {
        mode: "reference-week",
        referenceWeekStart,
        excludeOneTime: false,
      };
      const parsed = parseScheduleFile(nextFile.name, contents, nextFile.type, options);
      setWarnings(parsed.warnings);
      if (parsed.commitments.length === 0) {
        setError(parsed.warnings[0] ?? "No meetings could be imported.");
      }
      onSaveImport({
        filename: nextFile.name,
        source: "ics",
        commitments: parsed.commitments,
        importMode: options.mode,
        referenceWeekStart: options.referenceWeekStart,
        excludeOneTime: options.excludeOneTime,
        icsContents: contents,
      });
    } catch {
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
    if (dayStart >= dayEnd) {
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
    onApplyAvailability(freeTimeFromCommitments(commitments, { startMinutes: dayStart, endMinutes: dayEnd }));
    setError(null);
    setApplied(true);
  }

  function updateDayStart(next: number) {
    setDayStart(next);
    onImportHoursChange(next, dayEnd);
  }

  function updateDayEnd(next: number) {
    setDayEnd(next);
    onImportHoursChange(dayStart, next);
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

  const filename = importMeta?.filename ?? file?.name ?? null;
  const showFileSize = Boolean(file && filename === file.name);
  const icsOptions: IcsImportOptions | null =
    importMeta?.source === "ics" && importMeta.importMode && importMeta.referenceWeekStart
      ? {
          mode: importMeta.importMode,
          referenceWeekStart: importMeta.referenceWeekStart,
          excludeOneTime: importMeta.excludeOneTime === true,
        }
      : null;

  function changeIcsOptions(patch: Partial<IcsImportOptions>) {
    if (!icsOptions) {
      return;
    }
    setApplied(false);
    setError(null);
    onImportOptionsChange({ ...icsOptions, ...patch });
  }

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-page p-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-williams-light text-williams-text">
            <ExternalLink className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink">Import from WSO</h3>
            <p className="mt-0.5 text-sm text-muted">
              Export your Factrak schedule, then upload the ICS file here.
            </p>
            <a
              href={WSO_FACTRAK_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
            >
              Open WSO Factrak
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              className="mt-2 flex items-center gap-1 text-sm font-medium text-williams-text hover:text-williams-secondary"
              aria-expanded={instructionsOpen}
              onClick={() => setInstructionsOpen((current) => !current)}
            >
              How to export from WSO
              <ChevronDown className={`h-4 w-4 ${instructionsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {instructionsOpen && (
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
                <li>Open WSO Factrak.</li>
                <li>Select Your Courses.</li>
                <li>Select the appropriate semester.</li>
                <li>Click the three-dot menu next to Schedule.</li>
                <li>Select Export to calendar (.ics).</li>
                <li>Import the downloaded file below.</li>
              </ol>
            )}
          </div>
        </div>
      </section>

      <p className="text-sm text-muted">
        You can also import an ICS or CSV file from another calendar app.
      </p>

      {reusableSchedule && commitments.length === 0 && (
        <div className="rounded-xl border border-line bg-page p-3">
          <p className="text-sm text-muted">
            {reusableSchedule.filename} is saved from another semester and can be reused here as
            availability constraints.
          </p>
          <button
            type="button"
            className="mt-2 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
            onClick={onReuseSchedule}
          >
            Use previously imported schedule
          </button>
        </div>
      )}

      <div
        className={`rounded-xl border border-dashed px-3 py-5 text-center ${
          dragging ? "border-williams bg-williams-light" : "border-line bg-page"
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
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-williams-light text-williams-text">
          <Upload className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium text-ink">Drag and drop your schedule</p>
        <p className="mt-1 text-sm text-muted">ICS or CSV files</p>
        <button
          type="button"
          className="mt-3 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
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

      <div className="space-y-2 text-sm">
        <a
          href={`${import.meta.env.BASE_URL}sample-schedule.csv`}
          download="sample-schedule.csv"
          className="font-medium text-williams-text hover:text-williams-secondary"
        >
          Download sample CSV
        </a>
        <p className="flex items-center gap-1.5 text-muted">
          <Shield className="h-4 w-4" aria-hidden="true" />
          Your schedule stays on your device.
        </p>
      </div>

      {loading && (
        <p className="text-sm text-muted" role="status">
          Reading schedule…
        </p>
      )}
      {error && (
        <p className="text-sm text-closed" role="alert">
          {error}
        </p>
      )}
      {filename && (commitments.length > 0 || icsOptions) && (
        <p className="text-sm text-open" role="status">
          {filename}
          {showFileSize && file ? ` (${formatFileSize(file.size)})` : ""} · {commitments.length}{" "}
          {commitments.length === 1 ? "commitment" : "commitments"} extracted
        </p>
      )}
      {icsOptions && (
        <div className="space-y-2 rounded-xl border border-line bg-page p-3">
          <label className="block text-sm font-medium text-ink">
            Import mode
            <select
              aria-label="Import mode"
              className="mt-1 w-full rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink"
              value={icsOptions.mode}
              disabled={!importMeta?.hasIcsSource}
              onChange={(event) => changeIcsOptions({ mode: event.target.value as IcsImportMode })}
            >
              {ICS_IMPORT_MODES.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
          </label>
          {icsOptions.mode !== "entire" && (
            <label className="block text-sm font-medium text-ink">
              Reference week starts
              <input
                type="date"
                aria-label="Reference week starts"
                className="mt-1 w-full rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink"
                value={icsOptions.referenceWeekStart}
                disabled={!importMeta?.hasIcsSource}
                onChange={(event) => {
                  if (event.target.value) {
                    changeIcsOptions({ referenceWeekStart: event.target.value });
                  }
                }}
              />
            </label>
          )}
          {icsOptions.mode !== "recurring" && (
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={icsOptions.excludeOneTime}
                disabled={!importMeta?.hasIcsSource}
                onChange={(event) => changeIcsOptions({ excludeOneTime: event.target.checked })}
              />
              Exclude one-time appointments
            </label>
          )}
          <p className="text-sm text-muted">
            {icsOptions.mode === "reference-week"
              ? "Only events that occur during the selected seven-day period are imported."
              : icsOptions.mode === "recurring"
                ? "Only recurring meetings active during the reference week are imported."
                : "Every timed event in the file is converted into a weekly commitment."}
          </p>
          {!importMeta?.hasIcsSource && (
            <p className="text-sm text-muted">Replace the file to change the import mode or reference week.</p>
          )}
        </div>
      )}
      {importMeta?.reused && commitments.length > 0 && (
        <p className="text-sm text-muted">
          These meeting times are availability constraints
          {originTermLabel ? ` from ${originTermLabel}` : ""}. They do not mean you are enrolled in
          these courses this semester.
        </p>
      )}
      {warnings.length > 0 && commitments.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-muted">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {(commitments.length > 0 || icsOptions) && (
        <div className="space-y-3">
          {commitments.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <TimeField label="Day starts" minutes={dayStart} onChange={updateDayStart} />
            <TimeField label="Day ends" minutes={dayEnd} onChange={updateDayEnd} />
          </div>
          )}

          <ul className="space-y-2">
            {commitments.map((commitment) => (
              <li key={commitment.id} className="rounded-lg border border-line p-2.5">
                <input
                  aria-label="Commitment title"
                  value={commitment.title}
                  onChange={(event) => updateCommitment(commitment.id, { title: event.target.value })}
                  className="mb-2 w-full rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink"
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
                          selected
                            ? "border border-williams bg-williams-light text-williams-text"
                            : "border border-line text-muted hover:text-ink"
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
                  <TimeField
                    label="Start"
                    ariaLabel={`${commitment.title} start`}
                    minutes={commitment.startMinutes}
                    onChange={(startMinutes) => updateCommitment(commitment.id, { startMinutes })}
                  />
                  <TimeField
                    label="End"
                    ariaLabel={`${commitment.title} end`}
                    minutes={commitment.endMinutes}
                    onChange={(endMinutes) => updateCommitment(commitment.id, { endMinutes })}
                  />
                </div>
                <div className="mt-1 text-right">
                  <button
                    type="button"
                    className="text-xs font-medium text-muted hover:text-ink"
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

          {applied && <p className="text-sm text-open">Schedule applied to your availability.</p>}

          <div className="flex flex-wrap gap-2">
            {commitments.length > 0 && (
            <button
              type="button"
              onClick={applyImport}
              className="rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
            >
              Apply schedule
            </button>
            )}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-page"
            >
              Replace file
            </button>
            <button
              type="button"
              onClick={clearImport}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink hover:bg-page"
            >
              Clear import
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export { ScheduleUpload as ScheduleImport };
