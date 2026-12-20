export type TimeFormat = "12h" | "24h";

export const DEFAULT_TIME_FORMAT: TimeFormat = "12h";

export function isTimeFormat(value: unknown): value is TimeFormat {
  return value === "12h" || value === "24h";
}

export function formatClock(minutes: number, format: TimeFormat = DEFAULT_TIME_FORMAT): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (format === "24h") {
    return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
  }
  const suffix = hours < 12 ? "AM" : "PM";
  const displayHour = hours % 12 || 12;
  return mins === 0 ? `${displayHour} ${suffix}` : `${displayHour}:${mins.toString().padStart(2, "0")} ${suffix}`;
}

export function formatHourLabel(minutes: number, format: TimeFormat = DEFAULT_TIME_FORMAT): string {
  if (format === "24h") {
    return formatClock(minutes, format);
  }
  return formatClock(minutes, format).replace(":00 ", " ");
}

export function formatTimeInput(minutes: number, format: TimeFormat): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (format === "24h") {
    return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
  }
  const suffix = hours < 12 ? "AM" : "PM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${mins.toString().padStart(2, "0")} ${suffix}`;
}

export function parseDisplayTime(value: string, format: TimeFormat): number | null {
  const trimmed = value.trim().toUpperCase().replace(/\s+/g, " ");
  if (format === "24h") {
    const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (!match) {
      return null;
    }
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) {
      return null;
    }
    return hours * 60 + minutes;
  }

  const match = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/.exec(trimmed);
  if (!match) {
    return null;
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  if (hours < 1 || hours > 12 || minutes > 59) {
    return null;
  }
  if (match[3] === "AM") {
    hours = hours === 12 ? 0 : hours;
  } else {
    hours = hours === 12 ? 12 : hours + 12;
  }
  return hours * 60 + minutes;
}
