import type { DayCode, ScheduleCommitment } from "../../types/course";

export type ScheduleSourceKind = "ics" | "csv" | "pdf" | "screenshot";

export interface ScheduleParseResult {
  commitments: ScheduleCommitment[];
  warnings: string[];
}

export interface ScheduleParser {
  kind: ScheduleSourceKind;
  canParse: (fileName: string, mimeType: string) => boolean;
  parse: (contents: string) => ScheduleParseResult;
}

export interface DailyHours {
  startMinutes: number;
  endMinutes: number;
}

export const DAY_FROM_TOKEN: Record<string, DayCode> = {
  m: "M",
  mo: "M",
  mon: "M",
  monday: "M",
  t: "T",
  tu: "T",
  tue: "T",
  tues: "T",
  tuesday: "T",
  w: "W",
  we: "W",
  wed: "W",
  wednesday: "W",
  r: "R",
  th: "R",
  thu: "R",
  thur: "R",
  thurs: "R",
  thursday: "R",
  f: "F",
  fr: "F",
  fri: "F",
  friday: "F",
};
