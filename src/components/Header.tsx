import { Bookmark, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "../lib/theme";

interface HeaderProps {
  updatedAt: string | null;
  stale: boolean;
  view: "search" | "saved";
  savedCount: number;
  theme: ThemeMode;
  onViewChange: (view: "search" | "saved") => void;
  onToggleTheme: () => void;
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

export function Header({
  updatedAt,
  stale,
  view,
  savedCount,
  theme,
  onViewChange,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="border-b border-line bg-card">
      <div className="mx-auto flex max-w-[96rem] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-4 lg:px-6">
        <div>
          <p className="text-xs font-semibold tracking-wide text-williams-text">Williams College</p>
          <h1 className="text-xl font-semibold text-ink">Course Finder</h1>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <nav className="flex rounded-lg border border-line bg-page p-1" aria-label="Course views">
              <button
                type="button"
                aria-current={view === "search" ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium sm:px-3 ${
                  view === "search" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
                }`}
                onClick={() => onViewChange("search")}
              >
                Find Courses
              </button>
              <button
                type="button"
                aria-current={view === "saved" ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium sm:px-3 ${
                  view === "saved" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
                }`}
                onClick={() => onViewChange("saved")}
              >
                <Bookmark className="hidden h-4 w-4 sm:block" aria-hidden="true" />
                Saved Courses
                <span className="tabular-nums">{savedCount}</span>
              </button>
            </nav>
            <button
              type="button"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-card px-2.5 py-1.5 text-sm font-medium text-ink hover:bg-page sm:px-3"
              onClick={onToggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>
          <p className="text-xs text-muted">{formatUpdatedAt(updatedAt)}</p>
          {stale && (
            <p className="text-xs text-consent" role="status">
              Course data may be stale. Check the official catalog before registering.
            </p>
          )}
        </div>
      </div>
    </header>
  );
}
