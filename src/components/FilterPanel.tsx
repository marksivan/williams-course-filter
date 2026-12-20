import type { CourseFilters, CourseSection } from "../types/course";
import { EMPTY_FILTERS } from "../types/course";
import { activeFilterCount } from "../lib/filters";

interface FilterPanelProps {
  courses: CourseSection[];
  filters: CourseFilters;
  onChange: (filters: CourseFilters) => void;
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function FilterPanel({ courses, filters, onChange }: FilterPanelProps) {
  const subjects = uniqueSorted(courses.map((course) => course.subject));
  const types = uniqueSorted(courses.map((course) => course.sectionType));
  const enrollments = uniqueSorted(courses.map((course) => course.enrollment));
  const consents = uniqueSorted(courses.map((course) => course.consent));
  const count = activeFilterCount(filters);

  function update<K extends keyof CourseFilters>(key: K, value: CourseFilters[K]) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Filters</h2>
        {count > 0 && (
          <button
            type="button"
            className="text-sm font-medium text-[#4f0083] hover:underline"
            onClick={() => onChange(EMPTY_FILTERS)}
          >
            Reset all
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Department</span>
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            value={filters.subject}
            onChange={(event) => update("subject", event.target.value)}
          >
            <option value="">All departments</option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Division</span>
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            value={filters.division}
            onChange={(event) => update("division", event.target.value as CourseFilters["division"])}
          >
            <option value="">All divisions</option>
            <option value="I">Division I</option>
            <option value="II">Division II</option>
            <option value="III">Division III</option>
          </select>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Course type</span>
          <select
            className="w-full rounded-md border border-slate-300 px-3 py-2"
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
            className="w-full rounded-md border border-slate-300 px-3 py-2"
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
            className="w-full rounded-md border border-slate-300 px-3 py-2"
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

        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-slate-700">Keyword</span>
          <input
            type="search"
            value={filters.keyword}
            onChange={(event) => update("keyword", event.target.value)}
            placeholder="Title, instructor, or course code"
            className="w-full rounded-md border border-slate-300 px-3 py-2"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-3">
        {(
          [
            ["ws", "Writing Skills (WS)"],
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

      {count > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {filters.subject && (
            <FilterChip label={filters.subject} onClear={() => update("subject", "")} />
          )}
          {filters.division && (
            <FilterChip label={`Division ${filters.division}`} onClear={() => update("division", "")} />
          )}
          {filters.courseType && (
            <FilterChip label={filters.courseType} onClear={() => update("courseType", "")} />
          )}
          {filters.enrollment && (
            <FilterChip label={filters.enrollment} onClear={() => update("enrollment", "")} />
          )}
          {filters.consent && (
            <FilterChip label={filters.consent} onClear={() => update("consent", "")} />
          )}
          {filters.keyword && (
            <FilterChip label={`“${filters.keyword}”`} onClear={() => update("keyword", "")} />
          )}
          {filters.ws && <FilterChip label="WS" onClear={() => update("ws", false)} />}
          {filters.dpe && <FilterChip label="DPE" onClear={() => update("dpe", false)} />}
          {filters.qfr && <FilterChip label="QFR" onClear={() => update("qfr", false)} />}
        </div>
      )}
    </section>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-[#4f0083]"
    >
      {label} ×
    </button>
  );
}
