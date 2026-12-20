import { Bookmark, CalendarDays, ChevronDown, Clock, ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { activeAliases } from "../lib/crosslist";
import {
  consentLabel,
  consentTone,
  courseTypeLabel,
  enrollmentTone,
  formatMeetingDays,
  formatMeetingTime,
  offeringCode,
  offeringIdentifier,
  statusLabel,
} from "../lib/format";
import type { MatchResult, Meeting } from "../types/course";

interface CourseCardProps {
  result: MatchResult;
  saved: boolean;
  onToggleSave: () => void;
  conflicted?: boolean;
  onPreview?: () => void;
}

export function CourseCard({
  result,
  saved,
  onToggleSave,
  conflicted = false,
  onPreview,
}: CourseCardProps) {
  const { course, status, compatibleSecondaries, reasons, offering } = result;
  const aliases = activeAliases(offering);
  const [expanded, setExpanded] = useState(false);
  const enrollment = enrollmentTone(course.enrollment);
  const consent = consentTone(course.consent);
  const divisions = [
    ...new Set(
      aliases.flatMap((alias) => [
        alias.division,
        ...alias.crossListed.map((listing) => listing.division),
      ]).filter(Boolean),
    ),
  ];
  const requirements = aliases.reduce(
    (current, alias) => ({
      ws: current.ws || alias.requirements.ws,
      dpe: current.dpe || alias.requirements.dpe,
      qfr: current.qfr || alias.requirements.qfr,
    }),
    { ws: false, dpe: false, qfr: false },
  );

  return (
    <article
      className={`rounded-2xl border bg-card p-4 ${conflicted ? "border-red-300" : "border-line"}`}
      onMouseEnter={onPreview}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-williams">{offeringIdentifier(offering)}</p>
          <ToneBadge tone={enrollment}>{String(course.enrollment || "TBA")}</ToneBadge>
        </div>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved courses" : "Save course"}
          onClick={onToggleSave}
          className={`rounded-lg p-1.5 ${
            saved ? "text-williams" : "text-muted hover:bg-page hover:text-williams"
          }`}
        >
          <Bookmark className="h-5 w-5" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>

      <h3 className="mt-2 text-lg font-semibold leading-snug text-ink">{course.title}</h3>
      <p className="mt-1 text-sm text-muted">
        {course.instructors.length > 0 ? course.instructors.join(", ") : "Instructor TBA"}
        {" · "}
        {courseTypeLabel(course.sectionType)}
        {status !== "available" && (
          <>
            {" · "}
            <span className={status === "potential" ? "text-amber-800" : "text-emerald-800"}>
              {statusLabel(status)}
            </span>
          </>
        )}
      </p>

      <ul className="mt-3 space-y-1.5">
        {course.meetings.map((meeting, index) => (
          <MeetingRow key={`${course.id}-meeting-${index}`} meeting={meeting} index={index} />
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {divisions.map((division) => (
          <Badge key={division}>Division {division}</Badge>
        ))}
        {requirements.ws && <Badge>WS</Badge>}
        {requirements.dpe && <Badge>DPE</Badge>}
        {requirements.qfr && <Badge>QFR</Badge>}
        {consent && <ToneBadge tone={consent}>{consentLabel(course.consent)}</ToneBadge>}
        <span className="ml-auto flex items-center gap-3">
          {aliases.length === 1 && (
            <a
              href={course.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-williams hover:text-williams-secondary"
            >
              Course details
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-sm font-medium text-williams hover:text-williams-secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {aliases.length === 1 ? "More" : "Course details"}
            <ChevronDown className={`h-4 w-4 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </span>
      </div>

      {reasons.length > 0 && <p className="mt-2 text-sm text-amber-800">{reasons[0]}</p>}
      {conflicted && <p className="mt-2 text-sm text-red-700">Conflicts with another saved course.</p>}

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm text-muted">
          {aliases.map((alias) => (
            <p key={alias.id}>
              {alias.subject} {alias.number}
              {alias.division ? ` · Division ${alias.division}` : ""}
              {alias.classroom ? ` · ${alias.classroom}` : ""}
              {" · "}
              <a
                href={alias.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-williams hover:text-williams-secondary"
              >
                Official catalog
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </p>
          ))}
          {course.meetings.some((meeting) => meeting.classroom) && (
            <p>
              Classrooms:{" "}
              {[...new Set(course.meetings.map((meeting) => meeting.classroom).filter(Boolean))].join(", ")}
            </p>
          )}
          {offering.aliases.some((alias) => alias.cancelled) && (
            <p>
              Cancelled alias:{" "}
              {offering.aliases
                .filter((alias) => alias.cancelled)
                .map((alias) => `${alias.subject} ${alias.number}`)
                .join(", ")}
            </p>
          )}
          {compatibleSecondaries.length > 0 && (
            <div>
              <p className="font-medium text-ink">Lab or conference options</p>
              <ul className="mt-1 space-y-0.5">
                {compatibleSecondaries.map((section) => (
                  <li key={section.id}>
                    {offeringCode(section)} ·{" "}
                    {section.representative.meetings
                      .map((meeting) => `${formatMeetingDays(meeting)} ${formatMeetingTime(meeting)}`)
                      .join("; ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function MeetingRow({ meeting, index }: { meeting: Meeting; index: number }) {
  const Icon = index === 0 ? CalendarDays : Clock;
  const organizational = meeting.kind === "organizational" ? " · Organizational" : "";
  return (
    <li className="flex items-start gap-2 text-sm text-ink">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      <span>
        {formatMeetingDays(meeting)} · {formatMeetingTime(meeting)}
        {organizational}
      </span>
    </li>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-line bg-page px-2 py-0.5 text-xs text-muted">{children}</span>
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
    neutral: "bg-page text-muted",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes}`}>{children}</span>;
}
