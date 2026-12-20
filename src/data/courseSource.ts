import type { TermDataset, TermsManifest } from "../types/course";

export interface CourseSource {
  loadTerms(): Promise<TermsManifest>;
  loadTerm(file: string): Promise<TermDataset>;
}

function dataUrl(path: string): string {
  return `${import.meta.env.BASE_URL}data/${path}`;
}

async function readJson<T>(path: string, message: string): Promise<T> {
  const response = await fetch(dataUrl(path));
  if (!response.ok) {
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export const staticJsonCourseSource: CourseSource = {
  loadTerms() {
    return readJson<TermsManifest>("terms.json", "Could not load semester list.");
  },
  loadTerm(file: string) {
    return readJson<TermDataset>(file, "Could not load courses.");
  },
};
