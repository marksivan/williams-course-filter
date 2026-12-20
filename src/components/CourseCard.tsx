import type { ReactNode } from "react";
import { activeAliases } from "../lib/crosslist";
import {
  consentLabel,
  enrollmentTone,
  formatMeeting,
  offeringCode,
  statusLabel,
} from "../lib/format";
import type { MatchResult } from "../types/course";

interface CourseCardProps {
  result: MatchResult;
  saved: boolean;
  onToggleSave: () => void;
  conflicted?: boolean;
}

export function CourseCard({ result, saved, onToggleSave, conflicted = false }: CourseCardProps) {
  const { course, status, compatibleSecondaries, reasons, offering } = result;
  const aliases = activeAliases(offering);
  const tone = enrollmentTone(course.enrollment, course.consent);

  return (
    <article
      className={`rounded-lg border bg-white p-3 ${conflicted ? "border-red-300" : "border-slate-200"}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#4f0083]">{offeringCode(offering)}</p>
          <h3 className="text-base font-semibold text-slate-900">{course.title}</h3>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved courses" : "Save course"}
          onClick={onToggleSave}
          className={`rounded-md border px-2 py-1 text-sm ${
            saved ? "border-[#4f0083] bg-purple-50 text-[#4f0083]" : "border-slate-300 text-slate-600"
          }`}
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      <p className="mt-1 text-sm text-slate-700">
        {course.instructors.length > 0 ? course.instructors.join(", ") : "Instructor TBA"}
        {" · "}
        {course.sectionType}
        {status !== "available" && (
          <>
            {" · "}
            <span className={status === "potential" ? "text-amber-800" : "text-emerald-800"}>
              {statusLabel(status)}
            </span>
          </>
        )}
      </p>

      <ul className="mt-1 space-y-0.5 text-sm text-slate-700">
        {course.meetings.map((meeting, index) => (
          <li key={`${course.id}-meeting-${index}`}>{formatMeeting(meeting)}</li>
        ))}
      </ul>

      {aliases.length > 1 && (
        <ul className="mt-2 space-y-0.5 text-sm text-slate-600">
          {aliases.map((alias) => (
            <li key={alias.id}>
              {alias.subject} {alias.number}
              {alias.division ? ` · Division ${alias.division}` : ""}
              {alias.requirements.ws ? " · WS" : ""}
              {alias.requirements.dpe ? " · DPE" : ""}
              {alias.requirements.qfr ? " · QFR" : ""}
              {" · "}
              <a href={alias.url} target="_blank" rel="noreferrer" className="text-[#4f0083] hover:underline">
                Catalog
              </a>
            </li>
          ))}
        </ul>
      )}

      {offering.aliases.some((alias) => alias.cancelled) && (
        <p className="mt-1 text-sm text-slate-500">
          Cancelled alias:{" "}
          {offering.aliases
            .filter((alias) => alias.cancelled)
            .map((alias) => `${alias.subject} ${alias.number}`)
            .join(", ")}
        </p>
      )}

      {compatibleSecondaries.length > 0 && (
        <div className="mt-2 text-sm text-slate-700">
          <p className="font-medium text-slate-800">Lab or conference options</p>
          <ul className="mt-0.5 space-y-0.5">
            {compatibleSecondaries.map((section) => (
              <li key={section.id}>
                {offeringCode(section)} · {section.representative.meetings.map(formatMeeting).join("; ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-1.5">
        {aliases.length === 1 && course.division && <Badge>Division {course.division}</Badge>}
        {course.requirements.ws && <Badge>WS</Badge>}
        {course.requirements.dpe && <Badge>DPE</Badge>}
        {course.requirements.qfr && <Badge>QFR</Badge>}
        <ToneBadge tone={tone}>{String(course.enrollment)}</ToneBadge>
        {course.consent && course.consent !== "None" && course.consent !== "null" && (
          <ToneBadge tone="consent">{consentLabel(course.consent)}</ToneBadge>
        )}
      </div>

      {reasons.length > 0 && <p className="mt-1 text-sm text-amber-800">{reasons[0]}</p>}
      {conflicted && <p className="mt-1 text-sm text-red-700">Conflicts with another saved course.</p>}

      {aliases.length === 1 && (
        <a
          href={course.url}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-sm font-medium text-[#4f0083] hover:underline"
        >
          Official catalog
        </a>
      )}
    </article>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
      {children}
    </span>
  );
}

function ToneBadge({
  tone,
  children,
}: {
  tone: "open" | "closed" | "consent" | "neutral";
  children: ReactNode;
}) {
  const classes = {
    open: "bg-emerald-50 text-emerald-800",
    closed: "bg-red-50 text-red-800",
    consent: "bg-amber-50 text-amber-900",
    neutral: "bg-slate-50 text-slate-700",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes}`}>{children}</span>;
}
