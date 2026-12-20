import { useTimeFormat } from "../context/TimeFormatContext";

export function TimeFormatToggle() {
  const { format, setFormat } = useTimeFormat();

  return (
    <div
      className="inline-flex rounded-lg border border-line bg-page p-0.5"
      role="group"
      aria-label="12h / 24h"
    >
      {(["12h", "24h"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={format === option}
          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
            format === option ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
          }`}
          onClick={() => setFormat(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
