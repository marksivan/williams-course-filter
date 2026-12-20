import { useState } from "react";
import type { ImportedScheduleMeta, PreviousImportedSchedule } from "../hooks/useAvailability";
import type { AvailabilityDraft } from "../lib/availabilityStorage";
import type { IcsImportOptions } from "../lib/import";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";
import { AvailabilityPicker } from "./AvailabilityPicker";
import { ScheduleUpload } from "./ScheduleUpload";
import { TimeFormatToggle } from "./TimeFormatToggle";

interface AvailabilityPanelProps {
  ranges: AvailabilityRange[];
  draft: AvailabilityDraft;
  onDraftChange: (draft: AvailabilityDraft) => void;
  onRangesChange: (ranges: AvailabilityRange[]) => void;
  onApplyAvailability: (ranges: AvailabilityRange[]) => void;
  onClearAvailability: () => void;
  commitments: ScheduleCommitment[];
  importMeta: ImportedScheduleMeta | null;
  reusableSchedule: PreviousImportedSchedule | null;
  originTermLabel?: string;
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
  onSaveImport: (input: {
    filename: string;
    source: "ics" | "csv";
    commitments: ScheduleCommitment[];
    importMode?: ImportedScheduleMeta["importMode"];
    referenceWeekStart?: string;
    excludeOneTime?: boolean;
    icsContents?: string;
  }) => void;
  onImportHoursChange: (dayStartMinutes: number, dayEndMinutes: number) => void;
  onImportOptionsChange: (options: IcsImportOptions) => void;
  onReuseSchedule: () => void;
  onClearImport: () => void;
}

export function AvailabilityPanel({
  ranges,
  draft,
  onDraftChange,
  onRangesChange,
  onApplyAvailability,
  onClearAvailability,
  commitments,
  importMeta,
  reusableSchedule,
  originTermLabel,
  onCommitmentsChange,
  onSaveImport,
  onImportHoursChange,
  onImportOptionsChange,
  onReuseSchedule,
  onClearImport,
}: AvailabilityPanelProps) {
  const [tab, setTab] = useState<"manual" | "import">("manual");

  function clearImport() {
    onClearImport();
    setTab("manual");
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">Availability</h2>
        <TimeFormatToggle />
      </div>
      <div
        className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-page p-1"
        role="tablist"
        aria-label="Availability method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "manual"}
          className={`rounded-md px-2 py-1.5 text-sm font-medium ${
            tab === "manual" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
          }`}
          onClick={() => setTab("manual")}
        >
          Enter manually
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "import"}
          className={`rounded-md px-2 py-1.5 text-sm font-medium ${
            tab === "import" ? "bg-williams-light text-williams-text" : "text-muted hover:text-ink"
          }`}
          onClick={() => setTab("import")}
        >
          Import schedule
        </button>
      </div>

      <div className="mt-3">
        <div hidden={tab !== "manual"}>
          <AvailabilityPicker
            embedded
            ranges={ranges}
            draft={draft}
            onDraftChange={onDraftChange}
            onChange={onRangesChange}
            onClear={onClearAvailability}
          />
        </div>
        <div hidden={tab !== "import"}>
          <ScheduleUpload
            commitments={commitments}
            importMeta={importMeta}
            reusableSchedule={reusableSchedule}
            originTermLabel={originTermLabel}
            onCommitmentsChange={onCommitmentsChange}
            onSaveImport={onSaveImport}
            onImportHoursChange={onImportHoursChange}
            onImportOptionsChange={onImportOptionsChange}
            onReuseSchedule={onReuseSchedule}
            onApplyAvailability={onApplyAvailability}
            onClearImport={clearImport}
          />
        </div>
      </div>
    </section>
  );
}

export { AvailabilityPanel as AvailabilityCard };
