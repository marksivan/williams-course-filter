import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_DRAFT,
  latestReusableSchedule,
  readStoredAvailability,
  readStoredImports,
  writeStoredAvailability,
  writeStoredImports,
  type AvailabilityDraft,
  type StoredImportedSchedule,
  type StoredImportsState,
  type StoredTermImport,
} from "../lib/availabilityStorage";
import { parseIcsSchedule } from "../lib/import";
import type { IcsImportMode, IcsImportOptions } from "../lib/import";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";
import { DEFAULT_DAY_END, DEFAULT_DAY_START } from "../types/course";

export interface ImportedScheduleMeta {
  scheduleId: string;
  filename: string;
  source: "ics" | "csv";
  originTermId: string;
  reused: boolean;
  dayStartMinutes: number;
  dayEndMinutes: number;
  importMode?: IcsImportMode;
  referenceWeekStart?: string;
  excludeOneTime?: boolean;
  hasIcsSource: boolean;
}

export interface PreviousImportedSchedule {
  filename: string;
  originTermId: string;
  commitmentCount: number;
}

function emptyTerm(): StoredTermImport {
  return { scheduleId: null, appliedRanges: null, reused: false };
}

function scheduleForTerm(state: StoredImportsState, termId: string): StoredImportedSchedule | null {
  const scheduleId = state.terms[termId]?.scheduleId;
  if (!scheduleId) {
    return null;
  }
  return state.schedules.find((schedule) => schedule.id === scheduleId) ?? null;
}

export function useAvailability(termId: string) {
  const [manualRanges, setManualRanges] = useState<AvailabilityRange[]>(
    () => readStoredAvailability().ranges,
  );
  const [draft, setDraftState] = useState<AvailabilityDraft>(() => readStoredAvailability().draft);
  const [imports, setImports] = useState<StoredImportsState>(() => readStoredImports());

  useEffect(() => {
    writeStoredAvailability({ ranges: manualRanges, draft });
  }, [manualRanges, draft]);

  useEffect(() => {
    writeStoredImports(imports);
  }, [imports]);

  const termImport = termId ? (imports.terms[termId] ?? emptyTerm()) : emptyTerm();
  const activeSchedule = termId ? scheduleForTerm(imports, termId) : null;
  const commitments = activeSchedule?.commitments ?? [];
  const previousSchedule = termId ? latestReusableSchedule(imports, termId) : null;
  const ranges = useMemo(
    () => (termImport.appliedRanges ? termImport.appliedRanges : manualRanges),
    [manualRanges, termImport.appliedRanges],
  );

  const importMeta = useMemo<ImportedScheduleMeta | null>(
    () =>
      activeSchedule
        ? {
            scheduleId: activeSchedule.id,
            filename: activeSchedule.filename,
            source: activeSchedule.source,
            originTermId: activeSchedule.originTermId,
            reused: termImport.reused,
            dayStartMinutes: activeSchedule.dayStartMinutes,
            dayEndMinutes: activeSchedule.dayEndMinutes,
            importMode: activeSchedule.importMode,
            referenceWeekStart: activeSchedule.referenceWeekStart,
            excludeOneTime: activeSchedule.excludeOneTime,
            hasIcsSource: Boolean(activeSchedule.icsContents),
          }
        : null,
    [activeSchedule, termImport.reused],
  );

  const reusableSchedule = useMemo<PreviousImportedSchedule | null>(
    () =>
      !activeSchedule && previousSchedule
        ? {
            filename: previousSchedule.filename,
            originTermId: previousSchedule.originTermId,
            commitmentCount: previousSchedule.commitments.length,
          }
        : null,
    [activeSchedule, previousSchedule],
  );

  function setDraft(next: AvailabilityDraft | ((current: AvailabilityDraft) => AvailabilityDraft)) {
    setDraftState((current) => (typeof next === "function" ? next(current) : next));
  }

  function resetDraft() {
    setDraftState({ ...DEFAULT_DRAFT });
  }

  function setRanges(next: AvailabilityRange[]) {
    if (termId && imports.terms[termId]?.appliedRanges) {
      setImports((current) => ({
        ...current,
        terms: {
          ...current.terms,
          [termId]: {
            ...(current.terms[termId] ?? emptyTerm()),
            appliedRanges: next,
          },
        },
      }));
      return;
    }
    setManualRanges(next);
  }

  function applyImportedAvailability(next: AvailabilityRange[]) {
    if (!termId) {
      return;
    }
    setImports((current) => ({
      ...current,
      terms: {
        ...current.terms,
        [termId]: {
          ...(current.terms[termId] ?? emptyTerm()),
          appliedRanges: next,
        },
      },
    }));
  }

  function replaceTermSchedule(
    current: StoredImportsState,
    schedule: StoredImportedSchedule,
    reused: boolean,
  ): StoredImportsState {
    const previousId = current.terms[termId]?.scheduleId;
    const schedules = current.schedules.filter((item) => item.id !== schedule.id);
    const nextSchedules = [...schedules, schedule];
    const terms = {
      ...current.terms,
      [termId]: {
        scheduleId: schedule.id,
        appliedRanges: current.terms[termId]?.appliedRanges ?? null,
        reused,
      },
    };
    const stillUsed = Object.values(terms).some((term) => term.scheduleId === previousId);
    return {
      schedules: previousId && previousId !== schedule.id && !stillUsed
        ? nextSchedules.filter((item) => item.id !== previousId)
        : nextSchedules,
      terms,
    };
  }

  function saveImportedSchedule(input: {
    filename: string;
    source: "ics" | "csv";
    commitments: ScheduleCommitment[];
    dayStartMinutes?: number;
    dayEndMinutes?: number;
    importMode?: IcsImportMode;
    referenceWeekStart?: string;
    excludeOneTime?: boolean;
    icsContents?: string;
  }) {
    if (!termId) {
      return;
    }
    const schedule: StoredImportedSchedule = {
      id: crypto.randomUUID(),
      filename: input.filename,
      source: input.source,
      originTermId: termId,
      importedAt: new Date().toISOString(),
      dayStartMinutes: input.dayStartMinutes ?? DEFAULT_DAY_START,
      dayEndMinutes: input.dayEndMinutes ?? DEFAULT_DAY_END,
      commitments: input.commitments,
      importMode: input.importMode,
      referenceWeekStart: input.referenceWeekStart,
      excludeOneTime: input.excludeOneTime,
      icsContents: input.icsContents,
    };
    setImports((current) => replaceTermSchedule(current, schedule, false));
  }

  function updateImportOptions(options: IcsImportOptions) {
    if (!termId) {
      return;
    }
    setImports((current) => {
      const existing = scheduleForTerm(current, termId);
      if (!existing?.icsContents) {
        return current;
      }
      const parsed = parseIcsSchedule(existing.icsContents, options);
      return {
        ...current,
        schedules: current.schedules.map((schedule) =>
          schedule.id === existing.id
            ? {
                ...schedule,
                importMode: options.mode,
                referenceWeekStart: options.referenceWeekStart,
                excludeOneTime: options.excludeOneTime,
                commitments: parsed.commitments,
              }
            : schedule,
        ),
      };
    });
  }

  function setCommitments(next: ScheduleCommitment[]) {
    if (!termId) {
      return;
    }
    setImports((current) => {
      const existing = scheduleForTerm(current, termId);
      if (!existing) {
        if (next.length === 0) {
          return current;
        }
        return replaceTermSchedule(
          current,
          {
            id: crypto.randomUUID(),
            filename: "Imported schedule",
            source: next[0]?.source === "csv" ? "csv" : "ics",
            originTermId: termId,
            importedAt: new Date().toISOString(),
            dayStartMinutes: DEFAULT_DAY_START,
            dayEndMinutes: DEFAULT_DAY_END,
            commitments: next,
          },
          false,
        );
      }
      return {
        ...current,
        schedules: current.schedules.map((schedule) =>
          schedule.id === existing.id ? { ...schedule, commitments: next } : schedule,
        ),
      };
    });
  }

  function updateImportHours(dayStartMinutes: number, dayEndMinutes: number) {
    if (!termId) {
      return;
    }
    setImports((current) => {
      const existing = scheduleForTerm(current, termId);
      if (!existing) {
        return current;
      }
      return {
        ...current,
        schedules: current.schedules.map((schedule) =>
          schedule.id === existing.id ? { ...schedule, dayStartMinutes, dayEndMinutes } : schedule,
        ),
      };
    });
  }

  function reusePreviousSchedule() {
    if (!termId || !previousSchedule) {
      return;
    }
    const schedule: StoredImportedSchedule = {
      ...previousSchedule,
      id: crypto.randomUUID(),
      importedAt: new Date().toISOString(),
      commitments: previousSchedule.commitments.map((commitment) => ({
        ...commitment,
        id: crypto.randomUUID(),
      })),
    };
    setImports((current) => replaceTermSchedule(current, schedule, true));
  }

  function clearAvailability() {
    if (termId && imports.terms[termId]?.appliedRanges) {
      setImports((current) => ({
        ...current,
        terms: {
          ...current.terms,
          [termId]: {
            ...(current.terms[termId] ?? emptyTerm()),
            appliedRanges: [],
          },
        },
      }));
    } else {
      setManualRanges([]);
    }
    resetDraft();
  }

  function clearImport() {
    if (!termId) {
      return;
    }
    setImports((current) => {
      const previousId = current.terms[termId]?.scheduleId ?? null;
      const terms = {
        ...current.terms,
        [termId]: emptyTerm(),
      };
      const stillUsed = previousId
        ? Object.values(terms).some((term) => term.scheduleId === previousId)
        : false;
      return {
        schedules: previousId && !stillUsed
          ? current.schedules.filter((schedule) => schedule.id !== previousId)
          : current.schedules,
        terms,
      };
    });
    resetDraft();
  }

  return {
    ranges,
    setRanges,
    applyImportedAvailability,
    draft,
    setDraft,
    resetDraft,
    commitments,
    setCommitments,
    importMeta,
    reusableSchedule,
    saveImportedSchedule,
    updateImportHours,
    updateImportOptions,
    reusePreviousSchedule,
    clearAvailability,
    clearImport,
  };
}
