interface HeaderProps {
  updatedAt: string | null;
  stale: boolean;
  view: "search" | "saved";
  savedCount: number;
  onViewChange: (view: "search" | "saved") => void;
}

function formatUpdatedAt(value: string | null): string {
  if (!value) {
    return "Data update time unavailable";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return `Last updated ${value}`;
  }
  return `Last updated ${date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  })} ET`;
}

export function Header({ updatedAt, stale, view, savedCount, onViewChange }: HeaderProps) {
  return (
    <header className="border-b border-purple-100 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#4f0083]">Williams College</p>
          <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Course Finder</h1>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <nav className="flex gap-2" aria-label="Course views">
            <button
              type="button"
              aria-current={view === "search" ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                view === "search" ? "bg-[#4f0083] text-white" : "border border-slate-300 text-slate-700"
              }`}
              onClick={() => onViewChange("search")}
            >
              Find courses
            </button>
            <button
              type="button"
              aria-current={view === "saved" ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                view === "saved" ? "bg-[#4f0083] text-white" : "border border-slate-300 text-slate-700"
              }`}
              onClick={() => onViewChange("saved")}
            >
              Saved ({savedCount})
            </button>
          </nav>
          <p className="text-sm text-slate-600">{formatUpdatedAt(updatedAt)}</p>
          {stale && (
            <p className="text-sm text-amber-800" role="status">
              Course data may be stale. Check the official catalog before registering.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
