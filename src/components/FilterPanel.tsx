import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { consentLabel, courseTypeLabel } from "../lib/format";
import { divisionLabel, toggleValue } from "../lib/filters";
import type { CourseFilters, CourseSection, Division } from "../types/course";
import { EMPTY_FILTERS } from "../types/course";
import { DepartmentMultiSelect } from "./DepartmentMultiSelect";
import { FilterChips } from "./FilterChips";

interface FilterPanelProps {
  courses: CourseSection[];
  filters: CourseFilters;
  onChange: (filters: CourseFilters) => void;
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

const DIVISIONS: Division[] = ["I", "II", "III"];

export function sidebarFilterCount(filters: CourseFilters): number {
  return [
    filters.subjects.length > 0,
    filters.divisions.length > 0,
    filters.ws,
    filters.dpe,
    filters.qfr,
    filters.courseType,
    filters.enrollment,
    filters.consent,
  ].filter(Boolean).length;
}

export function FilterPanel({ courses, filters, onChange }: FilterPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const subjects = uniqueSorted([
    ...courses.map((course) => course.subject),
    ...courses.flatMap((course) => course.crossListed.map((item) => item.subject)),
  ]);
  const types = uniqueSorted(courses.map((course) => course.sectionType));
  const enrollments = uniqueSorted(
    courses.filter((course) => !course.cancelled).map((course) => course.enrollment),
  );
  const consents = uniqueSorted(
    courses.filter((course) => course.consent && course.consent !== "null").map((course) => course.consent),
  );
  const count = sidebarFilterCount(filters);
  const advancedActive = Boolean(filters.courseType || filters.enrollment || filters.consent);

  function update<K extends keyof CourseFilters>(key: K, value: CourseFilters[K]) {
    onChange({ ...filters, [key]: value });
  }

  const advancedChips = useMemo(() => {
    const items: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.courseType) {
      items.push({
        key: "type",
        label: `Course type: ${courseTypeLabel(filters.courseType)}`,
        onRemove: () => update("courseType", ""),
      });
    }
    if (filters.enrollment) {
      items.push({
        key: "enrollment",
        label: `Enrollment: ${filters.enrollment}`,
        onRemove: () => update("enrollment", ""),
      });
    }
    if (filters.consent) {
      items.push({
        key: "consent",
        label: `Consent: ${consentLabel(filters.consent)}`,
        onRemove: () => update("consent", ""),
      });
    }
    return items;
  }, [filters]);

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">Filters</h2>
        {count > 0 && (
          <button
            type="button"
            className="text-sm font-medium text-williams-text hover:text-williams-secondary"
            onClick={() => onChange({ ...EMPTY_FILTERS, keyword: filters.keyword })}
          >
            Reset filters
          </button>
        )}
      </div>

      <div className="mt-4 space-y-4">
        <DepartmentMultiSelect
          subjects={subjects}
          selected={filters.subjects}
          onChange={(subjects) => update("subjects", subjects)}
        />

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Division</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {DIVISIONS.map((division) => {
              const selected = filters.divisions.includes(division);
              return (
                <button
                  key={division}
                  type="button"
                  aria-pressed={selected}
                  className={`rounded-lg px-2 py-2 text-sm font-medium ${
                    selected
                      ? "border border-williams bg-williams-light text-williams-text"
                      : "border border-line bg-card text-muted hover:text-ink"
                  }`}
                  onClick={() => update("divisions", toggleValue(filters.divisions, division))}
                >
                  {divisionLabel(division)}
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Degree requirements</legend>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["ws", "Writing Skills"],
                ["dpe", "DPE"],
                ["qfr", "QFR"],
              ] as const
            ).map(([key, label]) => {
              const selected = filters[key];
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    selected
                      ? "border border-williams bg-williams-light text-williams-text"
                      : "border border-line text-muted hover:text-ink"
                  }`}
                  onClick={() => update(key, !selected)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-lg py-1 text-sm font-medium text-ink"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((current) => !current)}
          >
            Advanced filters
            {advancedChips.length > 0 ? ` (${advancedChips.length})` : ""}
            <ChevronDown
              className={`h-4 w-4 text-muted ${advancedOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {!advancedOpen && advancedActive && (
            <div className="mt-2">
              <FilterChips chips={advancedChips} />
            </div>
          )}
          {advancedOpen && (
            <div className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Course type</span>
                <select
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
                  value={filters.courseType}
                  onChange={(event) => update("courseType", event.target.value)}
                >
                  <option value="">All types</option>
                  {types.map((type) => (
                    <option key={type} value={type}>
                      {courseTypeLabel(type)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-ink">Enrollment status</span>
                <select
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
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
                <span className="mb-1.5 block font-medium text-ink">Consent requirements</span>
                <select
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
                  value={filters.consent}
                  onChange={(event) => update("consent", event.target.value)}
                >
                  <option value="">Any consent</option>
                  {consents.map((consent) => (
                    <option key={consent} value={consent}>
                      {consentLabel(consent)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}