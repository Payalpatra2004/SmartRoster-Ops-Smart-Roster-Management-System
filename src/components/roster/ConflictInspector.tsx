"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useApp } from "../AppContext";

export function ConflictInspector() {
  const { bootstrap, rosterData, assignBackupMulti, showToast } = useApp();
  const [showDetails, setShowDetails] = useState(false);
  const [advisorText, setAdvisorText] = useState<string | null>(null);
  const [loadingAdvisor, setLoadingAdvisor] = useState(false);

  const groupedGaps = useMemo(() => {
    if (!rosterData?.coverageMatrix || !bootstrap) return [];
    const gaps = rosterData.coverageMatrix.filter(
      (c) => c.status === "UNCOVERED" || c.status === "UNDERSTAFFED"
    );
    const byBrandDate = new Map<
      string,
      {
        date: string;
        brandId: string;
        brandName: string;
        ruleIds: string[];
        processes: string[];
        reason: string;
        topBackup:
          | { employeeId: string; employeeName: string; score: number; roleType: string }
          | null;
      }
    >();

    for (const g of gaps) {
      const key = `${g.date}::${g.brandId}`;
      const existing = byBrandDate.get(key);
      const matchingConflict = rosterData.conflicts.find(
        (c) =>
          c.date === g.date &&
          c.brandId === g.brandId &&
          (c.code === "UNCOVERED_REQUIRED_DAY" || c.code === "UNDERSTAFFED_PROCESS")
      );
      const topBackup =
        rosterData.backupHints[`${g.brandProcessRuleId}::${g.date}`]?.[0] ?? null;

      if (!existing) {
        byBrandDate.set(key, {
          date: g.date,
          brandId: g.brandId,
          brandName: g.brandName,
          ruleIds: [g.brandProcessRuleId],
          processes: [`${g.processCode} (${g.actualCount}/${g.minRequired})`],
          reason:
            matchingConflict?.rootCause ?? "Assigned resource unavailable",
          topBackup,
        });
      } else {
        existing.ruleIds.push(g.brandProcessRuleId);
        existing.processes.push(
          `${g.processCode} (${g.actualCount}/${g.minRequired})`
        );
        if (!existing.topBackup && topBackup) {
          existing.topBackup = topBackup;
        }
      }
    }

    return Array.from(byBrandDate.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }, [rosterData, bootstrap]);

  if (!rosterData?.roster || !bootstrap) return null;

  const hardErrors = rosterData.conflicts.filter((c) => c.severity === "ERROR");
  const softWarnings = rosterData.conflicts.filter(
    (c) => c.severity === "WARNING"
  );
  const nonGapErrors = hardErrors.filter(
    (c) =>
      c.code !== "UNCOVERED_REQUIRED_DAY" &&
      c.code !== "UNDERSTAFFED_PROCESS" &&
      c.code !== "LEAVE_COVERAGE_CONFLICT"
  );

  const handleExplain = async () => {
    if (!rosterData.roster) return;
    setLoadingAdvisor(true);
    try {
      const res = await fetch(
        `/api/rosters/${rosterData.roster.id}/explain-conflicts`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error("Failed to analyze conflicts");
      const data = (await res.json()) as { explanation: string };
      setAdvisorText(data.explanation);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Advisor error");
    } finally {
      setLoadingAdvisor(false);
    }
  };

  if (hardErrors.length === 0) {
    return (
      <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            All 15 brands have 100% required coverage and 0 hard scheduling conflicts.
            {softWarnings.length > 0 && (
              <span className="font-normal text-emerald-800">
                ({softWarnings.length} soft preference notes)
              </span>
            )}
          </div>
          {softWarnings.length > 0 && (
            <button
              onClick={() => setShowDetails((s) => !s)}
              className="flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
            >
              {showDetails ? "Hide" : "View"} Soft Preferences
              {showDetails ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        {showDetails && (
          <div className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg bg-white p-3 text-xs text-slate-600">
            {softWarnings.slice(0, 30).map((w, i) => (
              <div key={i}>
                • [{w.date}] {w.message}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-rose-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 bg-rose-50/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Action Needed: {groupedGaps.length} Brand Coverage Gap(s)
            {nonGapErrors.length > 0 &&
              ` · ${nonGapErrors.length} Rule Violation(s)`}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExplain}
            disabled={loadingAdvisor}
            className="flex items-center gap-1 rounded-lg border border-brand-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loadingAdvisor ? "Summarizing..." : "Explain Summary"}
          </button>
          <button
            onClick={() => setShowDetails((s) => !s)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            {showDetails ? "Hide Details" : `All Rules (${hardErrors.length})`}
          </button>
        </div>
      </div>

      {advisorText && (
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-800">
          <div className="mb-1 flex items-center justify-between font-bold">
            <span>Conflict Summary</span>
            <button
              onClick={() => setAdvisorText(null)}
              className="text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-sans leading-relaxed">
            {advisorText}
          </pre>
        </div>
      )}

      {/* Clean Grouped Action List */}
      <div className="max-h-[300px] divide-y divide-slate-100 overflow-y-auto">
        {groupedGaps.slice(0, 25).map((gap) => (
          <div
            key={`${gap.date}-${gap.brandId}`}
            className="flex flex-col justify-between gap-2 px-4 py-2.5 text-xs sm:flex-row sm:items-center"
          >
            <div>
              <div className="font-semibold text-slate-900">
                <span className="mr-2 font-mono text-rose-700">{gap.date}</span>
                {gap.brandName}{" "}
                <span className="font-normal text-slate-600">
                  [{gap.processes.join(", ")}]
                </span>
              </div>
              <div className="text-[11px] text-slate-500">{gap.reason}</div>
            </div>

            {gap.topBackup && (
              <button
                onClick={() =>
                  assignBackupMulti(
                    gap.ruleIds,
                    gap.date,
                    gap.topBackup!.employeeId
                  )
                }
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign {gap.topBackup.employeeName} ({gap.topBackup.roleType})
              </button>
            )}
          </div>
        ))}

        {nonGapErrors.map((err, idx) => (
          <div
            key={`rule-${idx}`}
            className="bg-amber-50/40 px-4 py-2.5 text-xs text-slate-800"
          >
            <span className="mr-2 rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-800">
              {err.code}
            </span>
            <strong>{err.date}</strong> · {err.message}
          </div>
        ))}
      </div>

      {showDetails && (
        <div className="max-h-48 overflow-y-auto border-t border-slate-200 bg-slate-50 px-4 py-3 text-[11px] text-slate-600">
          {hardErrors.map((c, i) => (
            <div key={i} className="py-0.5">
              • [{c.date}] <strong>{c.code}</strong>: {c.message}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
