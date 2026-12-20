import { useState } from "react";
import type { AvailabilityRange, ScheduleCommitment } from "../types/course";
import { AvailabilityPicker } from "./AvailabilityPicker";
import { ScheduleImport } from "./ScheduleImport";

interface AvailabilityCardProps {
  ranges: AvailabilityRange[];
  onRangesChange: (ranges: AvailabilityRange[]) => void;
  commitments: ScheduleCommitment[];
  onCommitmentsChange: (commitments: ScheduleCommitment[]) => void;
}

export function AvailabilityCard({
  ranges,
  onRangesChange,
  commitments,
  onCommitmentsChange,
}: AvailabilityCardProps) {
  const [tab, setTab] = useState<"manual" | "import">("manual");

  function clearImport() {
    onCommitmentsChange([]);
    onRangesChange([]);
    setTab("manual");
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3">
      <h2 className="text-base font-semibold text-slate-900">Availability</h2>
      <div className="mt-2 grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1" role="tablist" aria-label="Availability method">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "manual"}
          className={`rounded-md px-2 py-1.5 text-sm font-medium ${
            tab === "manual" ? "bg-[#4f0083] text-white" : "text-slate-700"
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
            tab === "import" ? "bg-[#4f0083] text-white" : "text-slate-700"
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
          <ScheduleImport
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
