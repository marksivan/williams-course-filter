import { ChevronDown, CircleHelp, ExternalLink, Shield, Upload } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ImportedScheduleMeta, PreviousImportedSchedule } from "../hooks/useAvailability";
import {
  formatWeekRange,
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
const GOOGLE_CALENDAR_URL = "https://calendar.google.com/";

type CalendarProvider = "wso" | "google";

const PROVIDERS: {
  id: CalendarProvider;
  name: string;
  detail: string;
  heading: string;
  openLabel: string;
  openUrl: string;
  steps: string[];
}[] = [
  {
    id: "wso",
    name: "WSO Factrak",
    detail: "Class schedule",
    heading: "How to export from WSO Factrak",
    openLabel: "Open WSO Factrak",
    openUrl: WSO_FACTRAK_URL,
    steps: [
      "Open WSO Factrak.",
      "Select Your Courses.",
      "Select the appropriate semester.",
      "Click the three-dot menu next to Schedule.",
      "Select Export to calendar (.ics).",
      "Import the downloaded file below.",
    ],
  },
  {
    id: "google",
    name: "Google Calendar",
    detail: "Personal schedule",
    heading: "How to export from Google Calendar",
    openLabel: "Open Google Calendar",
    openUrl: GOOGLE_CALENDAR_URL,
    steps: [
      "Open Google Calendar on your computer.",
      "Click the gear icon in the top-right corner.",
      "Select Settings.",
      "Select Import & export from the left sidebar.",
      "Click Export.",
      "Extract the downloaded ZIP file and upload the desired .ics file.",
    ],
  },
];

function WsoIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#580087" />
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fontFamily="Georgia, serif"
        fontSize="11"
        fontWeight="700"
        fill="#ffffff"
      >
        WSO
      </text>
    </svg>
  );
}

function GoogleCalendarIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-8 w-8" aria-hidden="true">
      <rect x="4" y="4" width="40" height="40" rx="8" fill="#ffffff" />
      <path d="M4 12c0-4.4 3.6-8 8-8h8v10H4v-2z" fill="#4285F4" />
      <path d="M36 4c4.4 0 8 3.6 8 8v2H28V4h8z" fill="#EA4335" />
      <path d="M4 34v2c0 4.4 3.6 8 8 8h8V34H4z" fill="#FBBC04" />
      <path d="M28 34h16v2c0 4.4-3.6 8-8 8h-8V34z" fill="#34A853" />
      <rect x="12" y="12" width="24" height="24" rx="2" fill="#ffffff" />
      <text
        x="24"
        y="30"
        textAnchor="middle"
        fontFamily="Arial, sans-serif"
        fontSize="16"
        fontWeight="700"
        fill="#1A73E8"
      >
        31
      </text>
    </svg>
  );
}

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
  const instructionsId = useId();
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [provider, setProvider] = useState<CalendarProvider>("wso");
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

  const selectedProvider = PROVIDERS.find((item) => item.id === provider) ?? PROVIDERS[0];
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
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Calendar provider">
        {PROVIDERS.map((item) => {
          const selected = item.id === provider;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              aria-label={`${item.name}, ${item.detail}`}
              className={`flex min-h-[5.5rem] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center ${
                selected
                  ? "border-williams bg-williams-light"
                  : "border-line bg-page hover:border-williams-secondary"
              }`}
              onClick={() => {
                setProvider(item.id);
                setInstructionsOpen(false);
              }}
            >
              {item.id === "wso" ? <WsoIcon /> : <GoogleCalendarIcon />}
              <span className="text-sm font-semibold text-ink">{item.name}</span>
              <span className="text-xs text-muted">{item.detail}</span>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border border-line bg-page">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-ink"
          aria-expanded={instructionsOpen}
          aria-controls={instructionsId}
          onClick={() => setInstructionsOpen((current) => !current)}
        >
          <CircleHelp className="h-4 w-4 shrink-0 text-williams-text" aria-hidden="true" />
          <span className="min-w-0 flex-1">{selectedProvider.heading}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted ${instructionsOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
        {instructionsOpen && (
          <div id={instructionsId} className="border-t border-line px-3 py-2">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
              {selectedProvider.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <a
              href={selectedProvider.openUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-williams px-3 py-2 text-sm font-medium text-white hover:bg-williams-secondary"
            >
              {selectedProvider.openLabel}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </section>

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
            <div className="space-y-1">
              <label className="block text-sm font-medium text-ink">
                Week starting
                <input
                  type="date"
                  aria-label="Week starting"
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
              <p className="text-sm text-ink">{formatWeekRange(icsOptions.referenceWeekStart)}</p>
              <p className="text-sm text-muted">
                Choose a typical week that represents your schedule. We'll use events from these seven
                days to determine when you're free.
              </p>
            </div>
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
                ? "Only recurring events active during the selected week are imported."
                : "Every timed event in the file is converted into a weekly commitment."}
          </p>
          {!importMeta?.hasIcsSource && (
            <p className="text-sm text-muted">Replace the file to change the import mode or selected week.</p>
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
