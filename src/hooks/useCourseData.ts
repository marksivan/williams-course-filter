import { useEffect, useState } from "react";
import { staticJsonCourseSource, type CourseSource } from "../data/courseSource";
import { defaultTermId } from "../lib/matching";
import type { CourseSection, TermInfo } from "../types/course";

interface CourseDataState {
  terms: TermInfo[];
  selectedTermId: string;
  courses: CourseSection[];
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  setSelectedTermId: (termId: string) => void;
}

export function useCourseData(source: CourseSource = staticJsonCourseSource): CourseDataState {
  const [terms, setTerms] = useState<TermInfo[]>([]);
  const [selectedTermId, setSelectedTermId] = useState("");
  const [courses, setCourses] = useState<CourseSection[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadTerms() {
      try {
        const manifest = await source.loadTerms();
        if (cancelled) {
          return;
        }
        setTerms(manifest.terms);
        setUpdatedAt(manifest.updatedAt);
        setSelectedTermId((current) => current || defaultTermId(manifest.terms));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load course data.");
          setLoading(false);
        }
      }
    }
    void loadTerms();
    return () => {
      cancelled = true;
    };
  }, [source]);

  useEffect(() => {
    if (!selectedTermId || terms.length === 0) {
      return;
    }
    const term = terms.find((item) => item.id === selectedTermId);
    if (!term) {
      return;
    }
    const termFile = term.file;
    const termLabel = term.label;
    let cancelled = false;
    setLoading(true);
    setError(null);
    async function loadCourses() {
      try {
        const dataset = await source.loadTerm(termFile);
        if (!cancelled) {
          setCourses(dataset.courses);
          setUpdatedAt(dataset.updatedAt);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setCourses([]);
          setError(err instanceof Error ? err.message : `Could not load ${termLabel} courses.`);
          setLoading(false);
        }
      }
    }
    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, [selectedTermId, source, terms]);

  return {
    terms,
    selectedTermId,
    courses,
    updatedAt,
    loading,
    error,
    setSelectedTermId,
  };
}
