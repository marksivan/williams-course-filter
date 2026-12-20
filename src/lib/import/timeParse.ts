export function parseFlexibleTime(value: string): number | null {
  const trimmed = value.trim().toLowerCase().replace(/\./g, "");
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(trimmed);
  if (!match) {
    return null;
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? "0");
  const suffix = match[3];
  if (minutes > 59) {
    return null;
  }
  if (suffix) {
    if (hours < 1 || hours > 12) {
      return null;
    }
    if (suffix === "am") {
      hours = hours === 12 ? 0 : hours;
    } else {
      hours = hours === 12 ? 12 : hours + 12;
    }
  } else if (hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
}

export function parseIcsDateTime(value: string): { minutes: number; date: Date | null; allDay: boolean } | null {
  const raw = value.trim();
  if (/^\d{8}$/.test(raw)) {
    const year = Number(raw.slice(0, 4));
    const month = Number(raw.slice(4, 6)) - 1;
    const day = Number(raw.slice(6, 8));
    return { minutes: 0, date: new Date(year, month, day), allDay: true };
  }
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?Z?$/.exec(raw);
  if (!match) {
    return null;
  }
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
  return {
    minutes: Number(match[4]) * 60 + Number(match[5]),
    date,
    allDay: false,
  };
}
