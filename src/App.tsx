import { AvailabilityPicker } from "./components/AvailabilityPicker";
import { CourseResults } from "./components/CourseResults";
import { FilterPanel } from "./components/FilterPanel";
import { Header } from "./components/Header";
import { SemesterSelect } from "./components/SemesterSelect";
import { useCourseData } from "./hooks/useCourseData";
import { useCourseSearch } from "./hooks/useCourseSearch";

export default function App() {
  const { terms, selectedTermId, courses, updatedAt, loading, error, setSelectedTermId } =
    useCourseData();
  const { ranges, setRanges, filters, setFilters, results } = useCourseSearch(courses);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header updatedAt={updatedAt} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <SemesterSelect terms={terms} value={selectedTermId} onChange={setSelectedTermId} />
            <p className="mt-3 text-sm text-slate-600 lg:hidden">
              {loading ? "Loading courses…" : `${results.length} matching courses`}
            </p>
          </section>
          <AvailabilityPicker ranges={ranges} onChange={setRanges} />
          <FilterPanel courses={courses} filters={filters} onChange={setFilters} />
        </div>
        <CourseResults results={results} loading={loading} error={error} />
      </main>
    </div>
  );
}
