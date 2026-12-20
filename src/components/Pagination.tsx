import { ChevronLeft, ChevronRight } from "lucide-react";
import { paginationSummary, visiblePages } from "../lib/pagination";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onPageChange: (page: number) => void;
  label?: string;
}

export function Pagination({
  page,
  pageSize,
  total,
  noun,
  onPageChange,
  label = "Pagination",
}: PaginationProps) {
  if (total === 0) {
    return null;
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">{paginationSummary(page, pageSize, total, noun)}</p>
      {totalPages > 1 && (
        <nav className="flex flex-wrap items-center gap-1" aria-label={label}>
          <button
            type="button"
            className="rounded-lg border border-line p-1.5 text-ink disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          {visiblePages(page, totalPages).map((item, index) =>
            item === "ellipsis" ? (
              <span key={`ellipsis-${index}`} className="px-1 text-sm text-muted" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                className={`min-w-8 rounded-lg px-2 py-1 text-sm ${
                  item === page
                    ? "bg-williams text-white"
                    : "border border-line bg-card text-ink hover:bg-page"
                }`}
                onClick={() => onPageChange(item)}
              >
                {item}
              </button>
            ),
          )}
          <button
            type="button"
            className="rounded-lg border border-line p-1.5 text-ink disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
