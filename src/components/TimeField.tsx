import { useEffect, useState } from "react";
import { useTimeFormat } from "../context/TimeFormatContext";
import { parseDisplayTime } from "../lib/timeFormat";

interface TimeFieldProps {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  ariaLabel?: string;
}

export function TimeField({ label, minutes, onChange, ariaLabel }: TimeFieldProps) {
  const { format, formatTimeInput } = useTimeFormat();
  const [text, setText] = useState(() => formatTimeInput(minutes));

  useEffect(() => {
    setText(formatTimeInput(minutes));
  }, [format, formatTimeInput, minutes]);

  function commit(value: string) {
    const parsed = parseDisplayTime(value, format);
    if (parsed === null) {
      setText(formatTimeInput(minutes));
      return;
    }
    onChange(parsed);
    setText(formatTimeInput(parsed));
  }

  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={ariaLabel ?? label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit(text);
          }
        }}
        className="w-full rounded-lg border border-line bg-card px-2 py-1.5 text-ink"
      />
    </label>
  );
}
