export type DayCode = "M" | "T" | "W" | "R" | "F";

export type SemesterId = "fall" | "winter" | "spring";

export type EnrollmentStatus = "Open" | "Closed" | "Cancelled" | string;

export type ConsentRequirement = "None" | "Inst" | "Dept" | string;

export type ComponentRole = "standalone" | "primary" | "secondary";

export type Division = "I" | "II" | "III";

export type MatchStatus = "confirmed" | "potential" | "available";

export interface Meeting {
  days: DayCode[];
  dayCodes: string;
  startMinutes: number | null;
  endMinutes: number | null;
  startLabel: string | null;
  endLabel: string | null;
  classroom: string | null;
  kind: "class" | "organizational" | string;
  tba: boolean;
  raw: string;
}

export interface CrossListing {
  subject: string;
  number: string;
  division: string | null;
  url: string;
}

export interface InstructorLink {
  name: string;
  factrakProfessorId?: number;
  factrakProfileUrl?: string;
}

export interface CourseSection {
  id: string;
  academicYear: string;
  semester: SemesterId;
  strm: string;
  subject: string;
  number: string;
  section: string;
  sectionType: string;
  title: string;
  shortTitle: string;
  instructors: string[];
  instructorUnixIds?: Array<string | null>;
  instructorLinks?: InstructorLink[];
  meetings: Meeting[];
  division: Division | null;
  requirements: {
    ws: boolean;
    dpe: boolean;
    qfr: boolean;
  };
  enrollment: EnrollmentStatus;
  consent: ConsentRequirement;
  classNumber: string;
  classroom: string | null;
  crsid: string | null;
  crossListed: CrossListing[];
  url: string;
  cancelled: boolean;
  tba: boolean;
  componentRole: ComponentRole;
  requiresSecondary: boolean;
}

export interface TermInfo {
  id: string;
  strm: string;
  label: string;
  academicYear: string;
  semester: SemesterId;
  file: string;
  updatedAt: string;
  courseCount: number;
}

export interface TermsManifest {
  updatedAt: string;
  catalogYear: string;
  terms: TermInfo[];
}

export interface TermDataset {
  term: TermInfo;
  updatedAt: string;
  courses: CourseSection[];
}

export interface AvailabilityRange {
  id: string;
  days: DayCode[];
  startMinutes: number;
  endMinutes: number;
}

export interface CourseFilters {
  subjects: string[];
  divisions: Division[];
  ws: boolean;
  dpe: boolean;
  qfr: boolean;
  courseType: string;
  enrollment: string;
  consent: string;
  keyword: string;
}

export interface CourseOffering {
  id: string;
  representative: CourseSection;
  aliases: CourseSection[];
}

export interface MatchResult {
  offering: CourseOffering;
  course: CourseSection;
  status: MatchStatus;
  compatibleSecondaries: CourseOffering[];
  reasons: string[];
}

export interface ScheduleCommitment {
  id: string;
  title: string;
  days: DayCode[];
  startMinutes: number;
  endMinutes: number;
  source: "ics" | "csv" | "manual";
}

export const EMPTY_FILTERS: CourseFilters = {
  subjects: [],
  divisions: [],
  ws: false,
  dpe: false,
  qfr: false,
  courseType: "",
  enrollment: "",
  consent: "",
  keyword: "",
};

export const DAY_OPTIONS: { code: DayCode; label: string; short: string }[] = [
  { code: "M", label: "Monday", short: "Mon" },
  { code: "T", label: "Tuesday", short: "Tue" },
  { code: "W", label: "Wednesday", short: "Wed" },
  { code: "R", label: "Thursday", short: "Thu" },
  { code: "F", label: "Friday", short: "Fri" },
];

export const DEFAULT_DAY_START = 9 * 60;
export const DEFAULT_DAY_END = 17 * 60;
