import { useMemo, useState } from "react";
import { activeFilterCount, divisionLabel, toggleValue } from "../lib/filters";
import type { CourseFilters, CourseSection, Division } from "../types/course";
import { EMPTY_FILTERS } from "../types/course";

interface FilterPanelProps {
  courses: CourseSection[];
  filters: CourseFilters;
  onChange: (filters: CourseFilters) => void;
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

const DIVISIONS: Division[] = ["I", "II", "III"];

export function FilterPanel({ courses, filters, onChange }: FilterPanelProps) {
  const [open, setOpen] = useState(false);
  const [departmentQuery, setDepartmentQuery] = useState("");
  const subjects = uniqueSorted([
    ...courses.map((course) => course.subject),
    ...courses.flatMap((course) => course.crossListed.map((item) => item.subject)),
  ]);
  const visibleSubjects = subjects.filter((subject) =>
    subject.toLowerCase().includes(departmentQuery.trim().toLowerCase()),
  );
  const types = uniqueSorted(courses.map((course) => course.sectionType));
  const enrollments = uniqueSorted(
    courses.filter((course) => !course.cancelled).map((course) => course.enrollment),
  );
  const consents = uniqueSorted(
    courses.filter((course) => course.consent && course.consent !== "null").map((course) => course.consent),
  );
  const count = activeFilterCount(filters);

  function update<K extends keyof CourseFilters>(key: K, value: CourseFilters[K]) {
    onChange({ ...filters, [key]: value });
  }

  const chips = useMemo(() => {
    const items: { key: string; label: string; clear: () => void }[] = [];
    for (const subject of filters.subjects) {
      items.push({
        key: `subject-${subject}`,
        label: subject,
        clear: () => update("subjects", filters.subjects.filter((item) => item !== subject)),
      });
    }
    for (const division of filters.divisions) {
      items.push({
        key: `division-${division}`,
        label: divisionLabel(division),
        clear: () => update("divisions", filters.divisions.filter((item) => item !== division)),
      });
    }
    if (filters.courseType) {
      items.push({ key: "type", label: filters.courseType, clear: () => update("courseType", "") });
    }
    if (filters.enrollment) {
      items.push({
        key: "enrollment",
        label: filters.enrollment,
        clear: () => update("enrollment", ""),
      });
    }
    if (filters.consent) {
      items.push({ key: "consent", label: filters.consent, clear: () => update("consent", "") });
    }
    if (filters.keyword) {
      items.push({
        key: "keyword",
        label: `“${filters.keyword}”`,
        clear: () => update("keyword", ""),
      });
    }
    if (filters.ws) items.push({ key: "ws", label: "WS", clear: () => update("ws", false) });
    if (filters.dpe) items.push({ key: "dpe", label: "DPE", clear: () => update("dpe", false) });
    if (filters.qfr) items.push({ key: "qfr", label: "QFR", clear: () => update("qfr", false) });
    return items;
  }, [filters]);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Filters</h2>
        <div className="flex items-center gap-2">
          {count > 0 && (
            <button
              type="button"
              className="text-sm font-medium text-[#4f0083] hover:underline"
              onClick={() => onChange(EMPTY_FILTERS)}
            >
              Clear all filters
            </button>
          )}
          <button
            type="button"
            className="rounded-md border border-slate-300 px-2 py-1 text-sm lg:hidden"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-medium text-[#4f0083]"
            >
              {chip.label} ×
            </button>
          ))}
        </div>
      )}

      <div className={`mt-3 space-y-3 ${open ? "block" : "hidden"} lg:block`}>
        <div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Departments</span>
            <input
              type="search"
              value={departmentQuery}
              onChange={(event) => setDepartmentQuery(event.target.value)}
              placeholder="Search departments"
              className="mb-2 w-full rounded-md border border-slate-300 px-2 py-1.5"
            />
          </label>
          <div className="max-h-36 overflow-auto rounded-md border border-slate-200 p-2">
            {visibleSubjects.map((subject) => (
              <label key={subject} className="flex items-center gap-2 py-0.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={filters.subjects.includes(subject)}
                  onChange={() => update("subjects", toggleValue(filters.subjects, subject))}
                />
                {subject}
              </label>
            ))}
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">Divisions</legend>
          <div className="flex flex-wrap gap-2">
            {DIVISIONS.map((division) => (
              <label key={division} className="flex items-center gap-1.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={filters.divisions.includes(division)}
                  onChange={() => update("divisions", toggleValue(filters.divisions, division))}
                />
                {division}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Course type</span>
            <select
              className="w-full rounded-md border border-slate-300 px-2 py-1.5"
              value={filters.courseType}
              onChange={(event) => update("courseType", event.target.value)}
            >
              <option value="">All types</option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Enrollment</span>
            <select
              className="w-full rounded-md border border-slate-300 px-2 py-1.5"
              value={filters.enrollment}
              onChange={(event) => update("enrollment", event.target.value)}
            >
              <option value="">Any status</option>
              {enrollments.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Consent</span>
            <select
              className="w-full rounded-md border border-slate-300 px-2 py-1.5"
              value={filters.consent}
              onChange={(event) => update("consent", event.target.value)}
            >
              <option value="">Any consent</option>
              {consents.map((consent) => (
                <option key={consent} value={consent}>
                  {consent === "Inst" ? "Instructor" : consent === "Dept" ? "Department" : consent}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Keyword</span>
            <input
              type="search"
              value={filters.keyword}
              onChange={(event) => update("keyword", event.target.value)}
              placeholder="Title, instructor, or course code"
              className="w-full rounded-md border border-slate-300 px-2 py-1.5"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-3">
          {(
            [
              ["ws", "WS"],
              ["dpe", "DPE"],
              ["qfr", "QFR"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(event) => update(key, event.target.checked)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
