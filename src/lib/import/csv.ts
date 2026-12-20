import type { ScheduleCommitment } from "../../types/course";
import { parseDayTokens } from "./days";
import { parseFlexibleTime } from "./timeParse";
import type { ScheduleParseResult, ScheduleParser } from "./types";

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (char === "," && !quoted) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

function headerIndex(headers: string[], names: string[]): number {
  return headers.findIndex((header) => names.includes(header));
}

export function parseCsvSchedule(contents: string): ScheduleParseResult {
  const lines = contents
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const warnings: string[] = [];
  if (lines.length === 0) {
    return { commitments: [], warnings: ["The CSV file is empty."] };
  }

  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase());
  const titleIndex = headerIndex(headers, ["title", "course", "name", "summary", "class"]);
  const daysIndex = headerIndex(headers, ["days", "day", "meeting days", "weekday"]);
  const startIndex = headerIndex(headers, ["start", "start time", "begin", "from"]);
  const endIndex = headerIndex(headers, ["end", "end time", "finish", "to"]);
  const hasHeader = titleIndex >= 0 || daysIndex >= 0 || startIndex >= 0;

  const rows = hasHeader ? lines.slice(1) : lines;
  const commitments: ScheduleCommitment[] = [];

  rows.forEach((line, index) => {
    const cells = splitCsvLine(line);
    const title = (hasHeader && titleIndex >= 0 ? cells[titleIndex] : cells[0]) || `Imported row ${index + 1}`;
    const daysValue = hasHeader && daysIndex >= 0 ? cells[daysIndex] : cells[hasHeader ? 1 : 1] ?? cells[0];
    const startValue = hasHeader && startIndex >= 0 ? cells[startIndex] : cells[2] ?? cells[1];
    const endValue = hasHeader && endIndex >= 0 ? cells[endIndex] : cells[3] ?? cells[2];
    const days = parseDayTokens(daysValue ?? "");
    const startMinutes = parseFlexibleTime(startValue ?? "");
    const endMinutes = parseFlexibleTime(endValue ?? "");
    if (days.length === 0 || startMinutes === null || endMinutes === null || endMinutes <= startMinutes) {
      warnings.push(`Row ${index + 1} could not be read as a weekday meeting.`);
      return;
    }
    commitments.push({
      id: `csv-${index}-${title}`,
      title,
      days,
      startMinutes,
      endMinutes,
      source: "csv",
    });
  });

  if (commitments.length === 0) {
    warnings.push("No valid meetings were found in the CSV file.");
  }
  return { commitments, warnings };
}

export const csvParser: ScheduleParser = {
  kind: "csv",
  canParse: (fileName, mimeType) =>
    fileName.toLowerCase().endsWith(".csv") || mimeType.includes("csv") || mimeType === "text/plain",
  parse: parseCsvSchedule,
};
