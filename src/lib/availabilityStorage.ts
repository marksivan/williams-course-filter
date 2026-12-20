import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../types/course";
import { DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";
import { isIcsImportMode, isIsoDate, type IcsImportMode } from "./import/icsOptions";
import { DEFAULT_TIME_FORMAT, isTimeFormat, type TimeFormat } from "./timeFormat";

const AVAILABILITY_KEY = "williams-course-finder:availability:v1";
const IMPORTS_KEY = "williams-course-finder:imports:v2";
const LEGACY_IMPORTS_KEY = "williams-course-finder:imports:v1";
const TIME_FORMAT_KEY = "williams-course-finder:time-format:v1";

const DAY_CODES: DayCode[] = ["M", "T", "W", "R", "F"];

export interface AvailabilityDraft {
  days: DayCode[];
  startMinutes: number;
  endMinutes: number;
}

export interface StoredAvailability {
  ranges: AvailabilityRange[];
  draft: AvailabilityDraft;
}

export interface StoredImportedSchedule {
  id: string;
  filename: string;
  source: "ics" | "csv";
  originTermId: string;
  importedAt: string;
  dayStartMinutes: number;
  dayEndMinutes: number;
  commitments: ScheduleCommitment[];
  importMode?: IcsImportMode;
  referenceWeekStart?: string;
  excludeOneTime?: boolean;
  icsContents?: string;
}

export interface StoredTermImport {
  scheduleId: string | null;
  appliedRanges: AvailabilityRange[] | null;
  reused: boolean;
}

export interface StoredImportsState {
  schedules: StoredImportedSchedule[];
  terms: Record<string, StoredTermImport>;
}

export const DEFAULT_DRAFT: AvailabilityDraft = {
  days: [],
  startMinutes: DEFAULT_DAY_START,
  endMinutes: DEFAULT_DAY_END,
};

function isDayCode(value: unknown): value is DayCode {
  return typeof value === "string" && DAY_CODES.includes(value as DayCode);
}

function isMinutes(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 24 * 60;
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Availability still works for this visit if storage is unavailable.
  }
}

function parseRange(value: unknown): AvailabilityRange | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const range = value as AvailabilityRange;
  if (
    typeof range.id !== "string" ||
    !Array.isArray(range.days) ||
    !range.days.every(isDayCode) ||
    !isMinutes(range.startMinutes) ||
    !isMinutes(range.endMinutes) ||
    range.endMinutes <= range.startMinutes
  ) {
    return null;
  }
  return {
    id: range.id,
    days: range.days,
    startMinutes: range.startMinutes,
    endMinutes: range.endMinutes,
  };
}

function parseDraft(value: unknown): AvailabilityDraft {
  if (!value || typeof value !== "object") {
    return { ...DEFAULT_DRAFT };
  }
  const draft = value as AvailabilityDraft;
  return {
    days: Array.isArray(draft.days) ? draft.days.filter(isDayCode) : [],
    startMinutes: isMinutes(draft.startMinutes) ? draft.startMinutes : DEFAULT_DAY_START,
    endMinutes: isMinutes(draft.endMinutes) ? draft.endMinutes : DEFAULT_DAY_END,
  };
}

function parseCommitment(value: unknown): ScheduleCommitment | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const commitment = value as ScheduleCommitment;
  if (
    typeof commitment.id !== "string" ||
    typeof commitment.title !== "string" ||
    !Array.isArray(commitment.days) ||
    !commitment.days.every(isDayCode) ||
    !isMinutes(commitment.startMinutes) ||
    !isMinutes(commitment.endMinutes)
  ) {
    return null;
  }
  return {
    id: commitment.id,
    title: commitment.title,
    days: commitment.days,
    startMinutes: commitment.startMinutes,
    endMinutes: commitment.endMinutes,
    source: commitment.source === "csv" ? "csv" : "ics",
  };
}

export function readStoredAvailability(): StoredAvailability {
  const parsed = readJson(AVAILABILITY_KEY);
  if (!parsed || typeof parsed !== "object") {
    return { ranges: [], draft: { ...DEFAULT_DRAFT } };
  }
  const stored = parsed as StoredAvailability;
  return {
    ranges: Array.isArray(stored.ranges)
      ? stored.ranges.map(parseRange).filter((range): range is AvailabilityRange => range !== null)
      : [],
    draft: parseDraft(stored.draft),
  };
}

export function writeStoredAvailability(value: StoredAvailability): void {
  writeJson(AVAILABILITY_KEY, value);
}

function parseSchedule(value: unknown): StoredImportedSchedule | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const stored = value as StoredImportedSchedule;
  if (typeof stored.id !== "string" || typeof stored.originTermId !== "string") {
    return null;
  }
  const commitments = Array.isArray(stored.commitments)
    ? stored.commitments
        .map(parseCommitment)
        .filter((commitment): commitment is ScheduleCommitment => commitment !== null)
    : [];
  const icsContents = typeof stored.icsContents === "string" ? stored.icsContents : undefined;
  if (commitments.length === 0 && !icsContents) {
    return null;
  }
  return {
    id: stored.id,
    filename: typeof stored.filename === "string" && stored.filename ? stored.filename : "Imported schedule",
    source: stored.source === "csv" ? "csv" : "ics",
    originTermId: stored.originTermId,
    importedAt: typeof stored.importedAt === "string" ? stored.importedAt : "",
    dayStartMinutes: isMinutes(stored.dayStartMinutes) ? stored.dayStartMinutes : DEFAULT_DAY_START,
    dayEndMinutes: isMinutes(stored.dayEndMinutes) ? stored.dayEndMinutes : DEFAULT_DAY_END,
    commitments,
    importMode: isIcsImportMode(stored.importMode) ? stored.importMode : undefined,
    referenceWeekStart: isIsoDate(stored.referenceWeekStart) ? stored.referenceWeekStart : undefined,
    excludeOneTime: stored.excludeOneTime === true,
    icsContents,
  };
}

function migrateLegacyImports(parsed: Record<string, unknown>): StoredImportsState {
  const schedules: StoredImportedSchedule[] = [];
  const terms: Record<string, StoredTermImport> = {};
  for (const [termId, value] of Object.entries(parsed)) {
    const commitments = Array.isArray(value)
      ? value.map(parseCommitment).filter((commitment): commitment is ScheduleCommitment => commitment !== null)
      : value && typeof value === "object" && Array.isArray((value as { commitments?: unknown }).commitments)
        ? ((value as { commitments: unknown[] }).commitments
            .map(parseCommitment)
            .filter((commitment): commitment is ScheduleCommitment => commitment !== null))
        : [];
    const appliedRanges =
      value && typeof value === "object" && Array.isArray((value as { appliedRanges?: unknown }).appliedRanges)
        ? ((value as { appliedRanges: unknown[] }).appliedRanges
            .map(parseRange)
            .filter((range): range is AvailabilityRange => range !== null))
        : null;
    if (commitments.length === 0 && !appliedRanges) {
      continue;
    }
    const scheduleId = `legacy-${termId}`;
    if (commitments.length > 0) {
      schedules.push({
        id: scheduleId,
        filename: "Imported schedule",
        source: commitments[0]?.source === "csv" ? "csv" : "ics",
        originTermId: termId,
        importedAt: "",
        dayStartMinutes: DEFAULT_DAY_START,
        dayEndMinutes: DEFAULT_DAY_END,
        commitments,
      });
    }
    terms[termId] = {
      scheduleId: commitments.length > 0 ? scheduleId : null,
      appliedRanges,
      reused: false,
    };
  }
  return { schedules, terms };
}

export function readStoredImports(): StoredImportsState {
  const current = readJson(IMPORTS_KEY);
  if (current && typeof current === "object" && !Array.isArray(current)) {
    const stored = current as StoredImportsState;
    const schedules = Array.isArray(stored.schedules)
      ? stored.schedules.map(parseSchedule).filter((schedule): schedule is StoredImportedSchedule => schedule !== null)
      : [];
    const terms: Record<string, StoredTermImport> = {};
    if (stored.terms && typeof stored.terms === "object") {
      for (const [termId, value] of Object.entries(stored.terms)) {
        if (!value || typeof value !== "object") {
          continue;
        }
        terms[termId] = {
          scheduleId: typeof value.scheduleId === "string" ? value.scheduleId : null,
          appliedRanges: Array.isArray(value.appliedRanges)
            ? value.appliedRanges.map(parseRange).filter((range): range is AvailabilityRange => range !== null)
            : null,
          reused: value.reused === true,
        };
      }
    }
    return { schedules, terms };
  }

  const legacy = readJson(LEGACY_IMPORTS_KEY);
  if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
    return migrateLegacyImports(legacy as Record<string, unknown>);
  }
  return { schedules: [], terms: {} };
}

export function writeStoredImports(value: StoredImportsState): void {
  writeJson(IMPORTS_KEY, value);
}

export function latestReusableSchedule(
  state: StoredImportsState,
  termId: string,
): StoredImportedSchedule | null {
  const currentId = state.terms[termId]?.scheduleId;
  const candidates = state.schedules
    .filter((schedule) => schedule.id !== currentId && schedule.commitments.length > 0)
    .sort((left, right) => right.importedAt.localeCompare(left.importedAt));
  return candidates[0] ?? null;
}

export function readStoredTimeFormat(): TimeFormat {
  try {
    const value = localStorage.getItem(TIME_FORMAT_KEY);
    return isTimeFormat(value) ? value : DEFAULT_TIME_FORMAT;
  } catch {
    return DEFAULT_TIME_FORMAT;
  }
}

export function writeStoredTimeFormat(format: TimeFormat): void {
  try {
    localStorage.setItem(TIME_FORMAT_KEY, format);
  } catch {
    // The preference still applies for this visit if storage is unavailable.
  }
}
