import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_DRAFT,
  readStoredAvailability,
  readStoredImports,
  writeStoredAvailability,
  writeStoredImports,
  type AvailabilityDraft,
  type StoredTermImport,
} from "../lib/availabilityStorage";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";

export function useAvailability(termId: string) {
  const [manualRanges, setManualRanges] = useState<AvailabilityRange[]>(
    () => readStoredAvailability().ranges,
  );
  const [draft, setDraftState] = useState<AvailabilityDraft>(() => readStoredAvailability().draft);
  const [importsByTerm, setImportsByTerm] = useState<Record<string, StoredTermImport>>(() =>
    readStoredImports(),
  );

  useEffect(() => {
    writeStoredAvailability({ ranges: manualRanges, draft });
  }, [manualRanges, draft]);

  useEffect(() => {
    writeStoredImports(importsByTerm);
  }, [importsByTerm]);

  const termImport = termId ? importsByTerm[termId] : undefined;
  const commitments = termImport?.commitments ?? [];
  const ranges = useMemo(
    () => (termImport?.appliedRanges ? termImport.appliedRanges : manualRanges),
    [manualRanges, termImport],
  );

  function setDraft(next: AvailabilityDraft | ((current: AvailabilityDraft) => AvailabilityDraft)) {
    setDraftState((current) => (typeof next === "function" ? next(current) : next));
  }

  function resetDraft() {
    setDraftState({ ...DEFAULT_DRAFT });
  }

  function setRanges(next: AvailabilityRange[]) {
    if (termId && importsByTerm[termId]?.appliedRanges) {
      setImportsByTerm((current) => ({
        ...current,
        [termId]: {
          commitments: current[termId]?.commitments ?? [],
          appliedRanges: next,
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
    setImportsByTerm((current) => ({
      ...current,
      [termId]: {
        commitments: current[termId]?.commitments ?? [],
        appliedRanges: next,
      },
    }));
  }

  function setCommitments(next: ScheduleCommitment[]) {
    if (!termId) {
      return;
    }
    setImportsByTerm((current) => ({
      ...current,
      [termId]: {
        commitments: next,
        appliedRanges: current[termId]?.appliedRanges ?? null,
      },
    }));
  }

  function clearAvailability() {
    if (termId && importsByTerm[termId]?.appliedRanges) {
      setImportsByTerm((current) => ({
        ...current,
        [termId]: {
          commitments: current[termId]?.commitments ?? [],
          appliedRanges: [],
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
    setImportsByTerm((current) => ({
      ...current,
      [termId]: { commitments: [], appliedRanges: null },
    }));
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
    clearAvailability,
    clearImport,
  };
}
