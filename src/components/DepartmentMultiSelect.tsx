import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { departmentMatches, departmentName } from "../lib/departments";
import { toggleValue } from "../lib/filters";
import { FilterChips } from "./FilterChips";

interface DepartmentMultiSelectProps {
  subjects: string[];
  selected: string[];
  onChange: (subjects: string[]) => void;
}

export function DepartmentMultiSelect({ subjects, selected, onChange }: DepartmentMultiSelectProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const visible = useMemo(
    () => subjects.filter((subject) => departmentMatches(subject, query)),
    [subjects, query],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    searchRef.current?.focus();
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  function toggle(subject: string) {
    onChange(toggleValue(selected, subject));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!open && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setQuery("");
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(visible.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
      return;
    }
    if (event.key === "Enter" && visible[activeIndex]) {
      event.preventDefault();
      toggle(visible[activeIndex]);
    }
  }

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <span className="mb-1.5 block text-sm font-medium text-ink">Departments</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className="flex w-full items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-left text-sm text-ink hover:border-williams-secondary"
        onClick={() => setOpen((current) => !current)}
      >
        <span className={selected.length === 0 ? "text-muted" : "text-ink"}>
          {selected.length === 0
            ? "Search departments"
            : `${selected.length} selected`}
        </span>
        <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
      </button>

      {selected.length > 0 && (
        <div className="mt-2">
          <FilterChips
            chips={selected.map((subject) => ({
              key: subject,
              label: `${departmentName(subject)} · ${subject}`,
              onRemove: () => onChange(selected.filter((item) => item !== subject)),
            }))}
          />
        </div>
      )}

      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-line bg-card p-2 shadow-sm">
          <label className="relative mb-2 block">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name or prefix"
              aria-label="Search departments"
              className="w-full rounded-lg border border-line bg-card py-2 pl-8 pr-2 text-sm text-ink"
            />
          </label>
          <ul id={listId} role="listbox" aria-multiselectable="true" className="max-h-56 overflow-auto">
            {visible.length === 0 ? (
              <li className="px-2 py-2 text-sm text-muted">No departments match.</li>
            ) : (
              visible.map((subject, index) => {
                const checked = selected.includes(subject);
                return (
                  <li key={subject}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={checked}
                      className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm ${
                        index === activeIndex ? "bg-williams-light text-williams-text" : "text-ink hover:bg-page"
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => toggle(subject)}
                    >
                      <span>
                        <span className="font-medium">{departmentName(subject)}</span>
                        <span className="ml-2 text-muted">{subject}</span>
                      </span>
                      {checked && <Check className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
