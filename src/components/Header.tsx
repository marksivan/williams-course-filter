import { Bookmark } from "lucide-react";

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
  return `Updated ${date.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  })} ET`;
}

export function Header({ updatedAt, stale, view, savedCount, onViewChange }: HeaderProps) {
  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-williams">Williams College</p>
          <h1 className="text-xl font-semibold text-ink">Course Finder</h1>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <nav
            className="flex rounded-lg border border-line bg-page p-1"
            aria-label="Course views"
          >
            <button
              type="button"
              aria-current={view === "search" ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                view === "search" ? "bg-card text-williams" : "text-muted hover:text-ink"
              }`}
              onClick={() => onViewChange("search")}
            >
              Find Courses
            </button>
            <button
              type="button"
              aria-current={view === "saved" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
                view === "saved" ? "bg-card text-williams" : "text-muted hover:text-ink"
              }`}
              onClick={() => onViewChange("saved")}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              Saved Courses
              <span className="tabular-nums">{savedCount}</span>
            </button>
          </nav>
          <p className="text-xs text-muted">{formatUpdatedAt(updatedAt)}</p>
          {stale && (
            <p className="text-xs text-amber-800" role="status">
              Course data may be stale. Check the official catalog before registering.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
