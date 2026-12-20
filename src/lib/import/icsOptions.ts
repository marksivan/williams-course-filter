export type IcsImportMode = "reference-week" | "recurring" | "entire";

export interface IcsImportOptions {
  mode: IcsImportMode;
  referenceWeekStart: string;
  excludeOneTime: boolean;
}

export const ICS_IMPORT_MODES: { id: IcsImportMode; label: string }[] = [
  { id: "reference-week", label: "Reference week" },
  { id: "recurring", label: "Recurring commitments only" },
  { id: "entire", label: "Entire imported schedule" },
];

export function isIcsImportMode(value: unknown): value is IcsImportMode {
  return value === "reference-week" || value === "recurring" || value === "entire";
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
