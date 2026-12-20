import type { TermInfo } from "../types/course";

interface SemesterSelectProps {
  terms: TermInfo[];
  value: string;
  onChange: (termId: string) => void;
}

export function SemesterSelect({ terms, value, onChange }: SemesterSelectProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">Semester</span>
      <select
        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-[#4f0083] focus:outline-none focus:ring-2 focus:ring-[#4f0083]/30"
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
