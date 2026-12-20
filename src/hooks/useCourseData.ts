import { useEffect, useState } from "react";
import type { CourseSection, TermDataset, TermInfo, TermsManifest } from "../types/course";
import { defaultTermId } from "../lib/matching";

interface CourseDataState {
  terms: TermInfo[];
  selectedTermId: string;
  courses: CourseSection[];
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  setSelectedTermId: (termId: string) => void;
}

function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`;
}

export function useCourseData(): CourseDataState {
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
        const response = await fetch(dataUrl("terms.json"));
        if (!response.ok) {
          throw new Error("Could not load semester list.");
        }
        const manifest = (await response.json()) as TermsManifest;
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
  }, []);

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
        const response = await fetch(dataUrl(termFile));
        if (!response.ok) {
          throw new Error(`Could not load ${termLabel} courses.`);
        }
        const dataset = (await response.json()) as TermDataset;
        if (!cancelled) {
          setCourses(dataset.courses);
          setUpdatedAt(dataset.updatedAt);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setCourses([]);
          setError(err instanceof Error ? err.message : "Could not load courses.");
          setLoading(false);
        }
      }
    }
    void loadCourses();
    return () => {
      cancelled = true;
    };
  }, [selectedTermId, terms]);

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
