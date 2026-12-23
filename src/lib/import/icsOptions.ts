export type IcsImportMode = "reference-week" | "recurring" | "entire";

export interface IcsImportOptions {
  mode: IcsImportMode;
  referenceWeekStart: string;
  excludeOneTime: boolean;
}

export const ICS_IMPORT_MODES: { id: IcsImportMode; label: string }[] = [
  { id: "reference-week", label: "Choose a week" },
  { id: "recurring", label: "Recurring events only" },
  { id: "entire", label: "Entire imported schedule" },
];

function addIsoDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

function formatIsoDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day)),
  );
}

export function formatWeekRange(start: string): string {
  if (!isIsoDate(start)) {
    return "";
  }
  const end = addIsoDays(start, 6);
  const startYear = start.slice(0, 4);
  const endYear = end.slice(0, 4);
  const startMonth = start.slice(5, 7);
  const endMonth = end.slice(5, 7);
  if (startYear === endYear && startMonth === endMonth) {
    return `${formatIsoDate(start, { month: "short", day: "numeric" })}–${formatIsoDate(end, { day: "numeric" })}, ${startYear}`;
  }
  if (startYear === endYear) {
    return `${formatIsoDate(start, { month: "short", day: "numeric" })} – ${formatIsoDate(end, { month: "short", day: "numeric" })}, ${startYear}`;
  }
  return `${formatIsoDate(start, { month: "short", day: "numeric", year: "numeric" })} – ${formatIsoDate(end, { month: "short", day: "numeric", year: "numeric" })}`;
}

export function isIcsImportMode(value: unknown): value is IcsImportMode {
  return value === "reference-week" || value === "recurring" || value === "entire";
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
