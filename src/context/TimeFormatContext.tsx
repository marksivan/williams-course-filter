import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { readStoredTimeFormat, writeStoredTimeFormat } from "../lib/availabilityStorage";
import {
  formatClock,
  formatHourLabel,
  formatTimeInput,
  type TimeFormat,
} from "../lib/timeFormat";

interface TimeFormatContextValue {
  format: TimeFormat;
  setFormat: (format: TimeFormat) => void;
  formatClock: (minutes: number) => string;
  formatHourLabel: (minutes: number) => string;
  formatTimeInput: (minutes: number) => string;
}

const TimeFormatContext = createContext<TimeFormatContextValue | null>(null);

export function TimeFormatProvider({ children }: { children: ReactNode }) {
  const [format, setFormatState] = useState<TimeFormat>(() => readStoredTimeFormat());

  const value = useMemo<TimeFormatContextValue>(
    () => ({
      format,
      setFormat(next) {
        setFormatState(next);
        writeStoredTimeFormat(next);
      },
      formatClock: (minutes) => formatClock(minutes, format),
      formatHourLabel: (minutes) => formatHourLabel(minutes, format),
      formatTimeInput: (minutes) => formatTimeInput(minutes, format),
    }),
    [format],
  );

  return <TimeFormatContext.Provider value={value}>{children}</TimeFormatContext.Provider>;
}

export function useTimeFormat(): TimeFormatContextValue {
  const context = useContext(TimeFormatContext);
  if (context) {
    return context;
  }
  return {
    format: "12h",
    setFormat: () => undefined,
    formatClock: (minutes) => formatClock(minutes, "12h"),
    formatHourLabel: (minutes) => formatHourLabel(minutes, "12h"),
    formatTimeInput: (minutes) => formatTimeInput(minutes, "12h"),
  };
}
