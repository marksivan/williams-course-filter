import { useEffect, useState } from "react";
import {
  DEFAULT_DRAFT,
  readStoredAvailability,
  readStoredImports,
  writeStoredAvailability,
  writeStoredImports,
  type AvailabilityDraft,
} from "../lib/availabilityStorage";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";

export function useAvailability(termId: string) {
  const [ranges, setRangesState] = useState<AvailabilityRange[]>(() => readStoredAvailability().ranges);
  const [draft, setDraftState] = useState<AvailabilityDraft>(() => readStoredAvailability().draft);
  const [importsByTerm, setImportsByTerm] = useState<Record<string, ScheduleCommitment[]>>(() =>
    readStoredImports(),
  );

  useEffect(() => {
    writeStoredAvailability({ ranges, draft });
  }, [ranges, draft]);

  useEffect(() => {
    writeStoredImports(importsByTerm);
  }, [importsByTerm]);

  const commitments = termId ? (importsByTerm[termId] ?? []) : [];

  function setRanges(next: AvailabilityRange[]) {
    setRangesState(next);
  }

  function setDraft(next: AvailabilityDraft | ((current: AvailabilityDraft) => AvailabilityDraft)) {
    setDraftState((current) => (typeof next === "function" ? next(current) : next));
  }

  function resetDraft() {
    setDraftState({ ...DEFAULT_DRAFT });
  }

  function setCommitments(next: ScheduleCommitment[]) {
    if (!termId) {
      return;
    }
    setImportsByTerm((current) => ({ ...current, [termId]: next }));
  }

  function clearImport() {
    setCommitments([]);
    setRangesState([]);
    setDraftState({ ...DEFAULT_DRAFT });
  }

  return {
    ranges,
    setRanges,
    draft,
    setDraft,
    resetDraft,
    commitments,
    setCommitments,
    clearImport,
  };
}
