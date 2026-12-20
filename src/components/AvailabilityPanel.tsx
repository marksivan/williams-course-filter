import { useState } from "react";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";
import { AvailabilityPicker } from "./AvailabilityPicker";
import { ScheduleUpload } from "./ScheduleUpload";

interface AvailabilityPanelProps {
  ranges: AvailabilityRange[];
  onRangesChange: (ranges: AvailabilityRange[]) => void;
  commitments: ScheduleCommitment[];
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
}

export function AvailabilityPanel({
  ranges,
  onRangesChange,
  commitments,
  onCommitmentsChange,
}: AvailabilityPanelProps) {
  const [tab, setTab] = useState<"manual" | "import">("manual");

  function clearImport() {
    onCommitmentsChange([]);
    onRangesChange([]);
    setTab("manual");
  }

  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <h2 className="text-base font-semibold text-ink">Availability</h2>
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
        {tab === "manual" ? (
          <AvailabilityPicker embedded ranges={ranges} onChange={onRangesChange} />
        ) : (
          <ScheduleUpload
            commitments={commitments}
            onCommitmentsChange={onCommitmentsChange}
            onApplyAvailability={onRangesChange}
            onClearImport={clearImport}
          />
        )}
      </div>
    </section>
  );
}

export { AvailabilityPanel as AvailabilityCard };
