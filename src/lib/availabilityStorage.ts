import type { AvailabilityRange, DayCode, ScheduleCommitment } from "../types/course";
import { DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";
import { DEFAULT_TIME_FORMAT, isTimeFormat, type TimeFormat } from "./timeFormat";

const AVAILABILITY_KEY = "williams-course-finder:availability:v1";
const IMPORTS_KEY = "williams-course-finder:imports:v1";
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

export interface StoredTermImport {
  commitments: ScheduleCommitment[];
  appliedRanges: AvailabilityRange[] | null;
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

export function readStoredImports(): Record<string, StoredTermImport> {
  const parsed = readJson(IMPORTS_KEY);
  if (!parsed || typeof parsed !== "object") {
    return {};
  }
  const result: Record<string, StoredTermImport> = {};
  for (const [termId, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      result[termId] = {
        commitments: value
          .map(parseCommitment)
          .filter((commitment): commitment is ScheduleCommitment => commitment !== null),
        appliedRanges: null,
      };
      continue;
    }
    if (!value || typeof value !== "object") {
      continue;
    }
    const stored = value as StoredTermImport;
    result[termId] = {
      commitments: Array.isArray(stored.commitments)
        ? stored.commitments
            .map(parseCommitment)
            .filter((commitment): commitment is ScheduleCommitment => commitment !== null)
        : [],
      appliedRanges: Array.isArray(stored.appliedRanges)
        ? stored.appliedRanges.map(parseRange).filter((range): range is AvailabilityRange => range !== null)
        : null,
    };
  }
  return result;
}

export function writeStoredImports(value: Record<string, StoredTermImport>): void {
  writeJson(IMPORTS_KEY, value);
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
