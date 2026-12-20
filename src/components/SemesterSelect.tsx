import type { TermInfo } from "../types/course";

interface SemesterSelectProps {
  terms: TermInfo[];
  value: string;
  onChange: (termId: string) => void;
}

export function SemesterSelect({ terms, value, onChange }: SemesterSelectProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">Semester</span>
      <select
        className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink hover:border-williams-secondary focus:border-williams"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {terms.map((term) => (
          <option key={term.id} value={term.id}>
            {term.label}
          </option>
        ))}
      </select>
    </label>
  );
}
