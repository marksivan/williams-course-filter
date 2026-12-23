import { csvParser } from "./csv";
import { icsParser, parseIcsSchedule } from "./ics";
import type { IcsImportOptions } from "./icsOptions";
import type { ScheduleParseResult, ScheduleParser, ScheduleSourceKind } from "./types";

const parsers: ScheduleParser[] = [icsParser, csvParser];

export function supportedImportKinds(): ScheduleSourceKind[] {
  return parsers.map((parser) => parser.kind);
}

export function parserForFile(fileName: string, mimeType = ""): ScheduleParser | null {
  return parsers.find((parser) => parser.canParse(fileName, mimeType)) ?? null;
}

export function parseScheduleFile(
  fileName: string,
  contents: string,
  mimeType = "",
  icsOptions?: IcsImportOptions,
): ScheduleParseResult {
  if (!contents.trim()) {
    return {
      commitments: [],
      warnings: ["The file is empty."],
    };
  }
  const parser = parserForFile(fileName, mimeType);
  if (!parser) {
    return {
      commitments: [],
      warnings: ["Unsupported file type. Import an ICS or CSV schedule."],
    };
  }
  if (parser.kind === "ics" && icsOptions) {
    return parseIcsSchedule(contents, icsOptions);
  }
  return parser.parse(contents);
}

export { freeTimeFromCommitments } from "./freeTime";
export { parseIcsSchedule, suggestReferenceWeekStart } from "./ics";
export type { IcsImportMode, IcsImportOptions } from "./icsOptions";
export { formatWeekRange, ICS_IMPORT_MODES } from "./icsOptions";
export type { DailyHours, ScheduleParseResult, ScheduleSourceKind } from "./types";
