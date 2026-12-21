import { Bookmark, CalendarDays, ChevronDown, Clock, ExternalLink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTimeFormat } from "../context/TimeFormatContext";
import { meetingsHaveUnknownTime } from "../lib/availability";
import { activeAliases } from "../lib/crosslist";
import { verifiedFactrakProfileUrl } from "../lib/factrak";
import {
  consentLabel,
  consentTone,
  courseTypeLabel,
  enrollmentTone,
  formatMeetingDays,
  formatMeetingTime,
  offeringCode,
  offeringIdentifier,
} from "../lib/format";
import type { InstructorLink, MatchResult, Meeting } from "../types/course";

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
  const { format } = useTimeFormat();
  const { course, status, compatibleSecondaries, reasons, offering } = result;
  const aliases = activeAliases(offering);
  const [expanded, setExpanded] = useState(false);
  const enrollment = enrollmentTone(course.enrollment);
  const consent = consentTone(course.consent);
  const unknownTime = course.tba || meetingsHaveUnknownTime(course.meetings);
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
  const knownMeetings = course.meetings.filter(
    (meeting) => !meeting.tba && meeting.startMinutes !== null && meeting.endMinutes !== null,
  );

  return (
    <article
      className={`rounded-2xl border bg-card p-3 hover:border-williams-secondary ${
        conflicted ? "border-closed" : "border-line"
      }`}
      onMouseEnter={onPreview}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-williams-text">{offeringIdentifier(offering)}</p>
          <ToneBadge tone={enrollment}>{String(course.enrollment || "TBA")}</ToneBadge>
          {unknownTime && <ToneBadge tone="neutral">Time TBA</ToneBadge>}
        </div>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved courses" : "Save course"}
          onClick={onToggleSave}
          className={`rounded-lg p-1.5 ${
            saved ? "text-williams-text" : "text-muted hover:bg-page hover:text-williams-text"
          }`}
        >
          <Bookmark className="h-5 w-5" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </div>

      <h3 className="mt-1 text-lg font-semibold leading-snug text-ink">
        <a
          href={course.url}
          target="_blank"
          rel="noreferrer"
          className="rounded-sm text-ink no-underline hover:text-williams-text hover:underline"
        >
          {course.title}
        </a>
      </h3>
      <div className="mt-0.5 flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm text-muted">
          <InstructorNames course={course} />
          {" · "}
          {courseTypeLabel(course.sectionType)}
        </p>
        <span className="flex items-center gap-3">
          {aliases.length === 1 && (
            <a
              href={course.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-williams-text hover:text-williams-secondary"
            >
              Course details
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-sm font-medium text-williams-text hover:text-williams-secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {aliases.length === 1 ? "More" : "Course details"}
            <ChevronDown className={`h-4 w-4 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </span>
      </div>

      {knownMeetings.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {knownMeetings.map((meeting, index) => (
            <MeetingRow
              key={`${course.id}-meeting-${index}`}
              meeting={meeting}
              index={index}
              format={format}
            />
          ))}
        </ul>
      )}

      {(unknownTime || status === "potential") && reasons[0] && (
        <p className="mt-1 text-sm text-muted">{conciseReason(reasons[0])}</p>
      )}

      {(divisions.length > 0 || requirements.ws || requirements.dpe || requirements.qfr || consent) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {divisions.map((division) => (
            <Badge key={division}>Division {division}</Badge>
          ))}
          {requirements.ws && <Badge>WS</Badge>}
          {requirements.dpe && <Badge>DPE</Badge>}
          {requirements.qfr && <Badge>QFR</Badge>}
          {consent && <ToneBadge tone={consent}>{consentLabel(course.consent)}</ToneBadge>}
        </div>
      )}
      {conflicted && <p className="mt-1.5 text-sm text-closed">Conflicts with another saved course.</p>}

      {expanded && (
        <div className="mt-2 space-y-1.5 border-t border-line pt-2 text-sm text-muted">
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
                className="inline-flex items-center gap-1 font-medium text-williams-text hover:text-williams-secondary"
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
                      .map((meeting) => `${formatMeetingDays(meeting)} ${formatMeetingTime(meeting, format)}`)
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

function InstructorNames({ course }: { course: MatchResult["course"] }) {
  const instructors: InstructorLink[] =
    course.instructorLinks && course.instructorLinks.length === course.instructors.length
      ? course.instructorLinks
      : course.instructors.map((name) => ({ name }));

  if (instructors.length === 0) {
    return <>Instructor TBA</>;
  }

  return (
    <>
      {instructors.map((instructor, index) => {
        const profileUrl = verifiedFactrakProfileUrl(
          instructor.factrakProfessorId,
          instructor.factrakProfileUrl,
        );
        return (
          <span key={`${course.id}-instructor-${index}`}>
            {index > 0 ? ", " : null}
            {profileUrl ? (
              <a
                href={profileUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-sm text-muted no-underline hover:underline"
              >
                {instructor.name}
                <ExternalLink className="ml-0.5 inline h-3 w-3 align-[-0.1em]" aria-hidden="true" />
              </a>
            ) : (
              instructor.name
            )}
          </span>
        );
      })}
    </>
  );
}

function conciseReason(reason: string): string {
  if (reason.includes("Tutorial")) {
    return "Tutorial time is arranged individually.";
  }
  if (reason.includes("lab or conference")) {
    return "A required lab or conference time is unconfirmed.";
  }
  return "Meeting time has not been confirmed.";
}

function MeetingRow({
  meeting,
  index,
  format,
}: {
  meeting: Meeting;
  index: number;
  format: "12h" | "24h";
}) {
  const Icon = index === 0 ? CalendarDays : Clock;
  const organizational = meeting.kind === "organizational" ? " · Organizational" : "";
  return (
    <li className="flex items-start gap-2 text-sm text-ink">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      <span>
        {formatMeetingDays(meeting)} · {formatMeetingTime(meeting, format)}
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
    open: "bg-open-bg text-open",
    closed: "bg-closed-bg text-closed",
    consent: "bg-consent-bg text-consent",
    neutral: "bg-unknown-bg text-unknown",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${classes}`}>{children}</span>;
}
