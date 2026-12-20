import { CalendarDays, LayoutList, Search } from "lucide-react";
import type { RefObject } from "react";
import { PAGE_SIZE_OPTIONS } from "../lib/pagination";
import { SORT_OPTIONS, type SortKey } from "../lib/sort";

interface ResultsToolbarProps {
  keyword: string;
  onKeywordChange: (keyword: string) => void;
  countLabel: string;
  sortKey: SortKey;
  onSortChange: (sortKey: SortKey) => void;
  pageSize: number;
  onPageSizeChange: (pageSize: number) => void;
  resultsView: "list" | "calendar";
  onResultsViewChange: (view: "list" | "calendar") => void;
  filterCount: number;
  onOpenFilters: () => void;
  filtersButtonRef?: RefObject<HTMLButtonElement | null>;
}

export function ResultsToolbar({
  keyword,
  onKeywordChange,
  countLabel,
  sortKey,
  onSortChange,
  pageSize,
  onPageSizeChange,
  resultsView,
  onResultsViewChange,
  filterCount,
  onOpenFilters,
  filtersButtonRef,
}: ResultsToolbarProps) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2 lg:hidden">
        <button
          ref={filtersButtonRef}
          type="button"
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-card px-3 text-sm font-medium text-ink"
          onClick={onOpenFilters}
        >
          Filters{filterCount > 0 ? ` (${filterCount})` : ""}
        </button>
      </div>

      <label className="relative block">
        <span className="sr-only">Search courses, instructors or course codes</span>
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" aria-hidden="true" />
        <input
          type="search"
          value={keyword}
          onChange={(event) => onKeywordChange(event.target.value)}
          placeholder="Search courses, instructors or course codes..."
          aria-label="Search courses, instructors or course codes..."
          className="w-full rounded-lg border border-line bg-card py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted"
        />
      </label>

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-3 py-2.5 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm font-medium text-ink">{countLabel}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="sr-only">Sort by</span>
            <select
              aria-label="Sort by"
              className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink"
              value={sortKey}
              onChange={(event) => onSortChange(event.target.value as SortKey)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <span className="sr-only">Offerings per page</span>
            <select
              aria-label="Offerings per page"
              className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm text-ink"
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size} per page
                </option>
              ))}
            </select>
          </label>
          <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Results view">
            <button
              type="button"
              aria-pressed={resultsView === "list"}
              aria-label="List view"
              className={`rounded-md p-1.5 ${
                resultsView === "list" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
              }`}
              onClick={() => onResultsViewChange("list")}
            >
              <LayoutList className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-pressed={resultsView === "calendar"}
              aria-label="Calendar view"
              className={`rounded-md p-1.5 ${
                resultsView === "calendar" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
              }`}
              onClick={() => onResultsViewChange("calendar")}
            >
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
