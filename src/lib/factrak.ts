import type { CourseSection, InstructorLink } from "../types/course";

export const FACTRAK_PROFILE_ORIGIN = "https://wso.williams.edu";
export const FACTRAK_PROFILE_PATH = "/factrak/professor/";

export interface FactrakProfessor {
  id: number;
  name: string;
  unixId?: string;
  nickname?: string;
}

export interface FactrakProfessorDirectory {
  updatedAt: string | null;
  source: string;
  professors: FactrakProfessor[];
}

export const EMPTY_FACTRAK_DIRECTORY: FactrakProfessorDirectory = {
  updatedAt: null,
  source: "https://wso.williams.edu/api/v2/factrak/professors",
  professors: [],
};

interface ProfessorIndex {
  byId: Map<number, FactrakProfessor>;
  byUnixId: Map<string, Set<number>>;
  byExactName: Map<string, Set<number>>;
  byNickname: Map<string, Set<number>>;
  byFirstLast: Map<string, Set<number>>;
}

export function factrakProfileUrl(professorId: number): string | null {
  if (!Number.isInteger(professorId) || professorId <= 0) {
    return null;
  }
  return `${FACTRAK_PROFILE_ORIGIN}${FACTRAK_PROFILE_PATH}${professorId}`;
}

export function verifiedFactrakProfileUrl(
  professorId?: number,
  profileUrl?: string,
): string | null {
  if (professorId === undefined) {
    return null;
  }
  const expected = factrakProfileUrl(professorId);
  if (!expected) {
    return null;
  }
  if (profileUrl && profileUrl !== expected) {
    return null;
  }
  return expected;
}

export function normalizeInstructorName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function firstLastName(normalized: string): string | null {
  const parts = normalized.split(" ").filter(Boolean);
  if (parts.length < 2) {
    return null;
  }
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

function addId(index: Map<string, Set<number>>, key: string, id: number) {
  if (!key) {
    return;
  }
  const current = index.get(key) ?? new Set<number>();
  current.add(id);
  index.set(key, current);
}

export function buildProfessorIndex(directory: FactrakProfessorDirectory): ProfessorIndex {
  const index: ProfessorIndex = {
    byId: new Map(),
    byUnixId: new Map(),
    byExactName: new Map(),
    byNickname: new Map(),
    byFirstLast: new Map(),
  };

  for (const professor of directory.professors) {
    if (!Number.isInteger(professor.id) || professor.id <= 0 || !professor.name.trim()) {
      continue;
    }
    index.byId.set(professor.id, professor);
    if (professor.unixId) {
      addId(index.byUnixId, professor.unixId.trim().toLowerCase(), professor.id);
    }
    const exact = normalizeInstructorName(professor.name);
    addId(index.byExactName, exact, professor.id);
    const firstLast = firstLastName(exact);
    if (firstLast) {
      addId(index.byFirstLast, firstLast, professor.id);
    }
    if (professor.nickname) {
      addId(index.byNickname, normalizeInstructorName(professor.nickname), professor.id);
    }
  }

  return index;
}

function uniqueId(ids: Set<number> | undefined): number | "ambiguous" | null {
  if (!ids || ids.size === 0) {
    return null;
  }
  if (ids.size > 1) {
    return "ambiguous";
  }
  return [...ids][0] ?? null;
}

export function resolveInstructorLink(
  name: string,
  directory: FactrakProfessorDirectory,
  unixId?: string | null,
  index: ProfessorIndex = buildProfessorIndex(directory),
): InstructorLink {
  const link: InstructorLink = { name };
  const candidates = [
    unixId ? uniqueId(index.byUnixId.get(unixId.trim().toLowerCase())) : null,
    uniqueId(index.byExactName.get(normalizeInstructorName(name))),
    uniqueId(index.byNickname.get(normalizeInstructorName(name))),
    uniqueId(index.byFirstLast.get(firstLastName(normalizeInstructorName(name)) ?? "")),
  ];

  for (const candidate of candidates) {
    if (candidate === "ambiguous") {
      return link;
    }
    if (typeof candidate === "number") {
      const profileUrl = factrakProfileUrl(candidate);
      if (!profileUrl || !index.byId.has(candidate)) {
        return link;
      }
      return {
        name,
        factrakProfessorId: candidate,
        factrakProfileUrl: profileUrl,
      };
    }
  }

  return link;
}

export function annotateCourseInstructors(
  course: CourseSection,
  directory: FactrakProfessorDirectory,
  index: ProfessorIndex = buildProfessorIndex(directory),
): CourseSection {
  const instructorLinks = course.instructors.map((name, position) => {
    const existing = course.instructorLinks?.[position];
    const verified = verifiedFactrakProfileUrl(existing?.factrakProfessorId, existing?.factrakProfileUrl);
    if (existing && verified && existing.name === name) {
      return {
        name,
        factrakProfessorId: existing.factrakProfessorId,
        factrakProfileUrl: verified,
      };
    }
    return resolveInstructorLink(name, directory, course.instructorUnixIds?.[position], index);
  });

  return { ...course, instructorLinks };
}

export function parseFactrakDirectory(payload: unknown): FactrakProfessorDirectory {
  if (!payload || typeof payload !== "object") {
    return EMPTY_FACTRAK_DIRECTORY;
  }
  const record = payload as Partial<FactrakProfessorDirectory>;
  const professors = Array.isArray(record.professors) ? record.professors : [];
  return {
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : null,
    source: typeof record.source === "string" ? record.source : EMPTY_FACTRAK_DIRECTORY.source,
    professors: professors.flatMap((professor) => {
      if (!professor || typeof professor !== "object") {
        return [];
      }
      const item = professor as Partial<FactrakProfessor>;
      if (!Number.isInteger(item.id) || (item.id ?? 0) <= 0 || typeof item.name !== "string" || !item.name.trim()) {
        return [];
      }
      const cleaned: FactrakProfessor = {
        id: item.id as number,
        name: item.name.trim(),
      };
      if (typeof item.unixId === "string" && item.unixId.trim()) {
        cleaned.unixId = item.unixId.trim();
      }
      if (typeof item.nickname === "string" && item.nickname.trim()) {
        cleaned.nickname = item.nickname.trim();
      }
      return [cleaned];
    }),
  };
}
