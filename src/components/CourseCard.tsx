import type { ReactNode } from "react";
import { consentLabel, courseCode, formatMeeting } from "../lib/format";
import type { MatchResult } from "../types/course";

interface CourseCardProps {
  result: MatchResult;
}

export function CourseCard({ result }: CourseCardProps) {
  const { course, status, compatibleSecondaries, reasons } = result;
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#4f0083]">{courseCode(course)}</p>
          <h3 className="text-lg font-semibold text-slate-900">{course.title}</h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            status === "confirmed" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
          }`}
        >
          {status === "confirmed" ? "Confirmed match" : "Potential match"}
        </span>
      </div>

      <p className="mt-2 text-sm text-slate-700">
        {course.instructors.length > 0 ? course.instructors.join(", ") : "Instructor TBA"}
      </p>
      <p className="mt-1 text-sm text-slate-600">{course.sectionType}</p>

      <ul className="mt-3 space-y-1 text-sm text-slate-700">
        {course.meetings.map((meeting, index) => (
          <li key={`${course.id}-meeting-${index}`}>{formatMeeting(meeting)}</li>
        ))}
      </ul>

      {compatibleSecondaries.length > 0 && (
        <div className="mt-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700">
          <p className="font-medium text-slate-800">Compatible lab or conference sections</p>
          <ul className="mt-1 space-y-1">
            {compatibleSecondaries.map((section) => (
              <li key={section.id}>
                {courseCode(section)} · {section.meetings.map(formatMeeting).join("; ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {course.division && <Badge>Division {course.division}</Badge>}
        {course.requirements.ws && <Badge>WS</Badge>}
        {course.requirements.dpe && <Badge>DPE</Badge>}
        {course.requirements.qfr && <Badge>QFR</Badge>}
        <Badge>{String(course.enrollment)}</Badge>
        <Badge>{consentLabel(course.consent)}</Badge>
      </div>

      {course.crossListed.length > 1 && (
        <p className="mt-3 text-sm text-slate-600">
          Cross-listed as{" "}
          {course.crossListed
            .filter((item) => item.subject !== course.subject || item.number !== course.number)
            .map((item) => `${item.subject} ${item.number}${item.division ? ` (Div ${item.division})` : ""}`)
            .join(", ")}
        </p>
      )}

      {reasons.length > 0 && <p className="mt-2 text-sm text-amber-800">{reasons[0]}</p>}

      <a
        href={course.url}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-block text-sm font-medium text-[#4f0083] hover:underline"
      >
        View in the official catalog
      </a>
    </article>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700">
      {children}
    </span>
  );
}
