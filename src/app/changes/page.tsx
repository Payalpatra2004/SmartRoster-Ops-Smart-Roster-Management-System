"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  BackupCandidate,
  GeneratedConflict,
  LeaveType,
  OperatingMode,
} from "@/lib/engine/types";
import { useApp } from "@/components/AppContext";

interface GapRecommendationItem {
  date: string;
  brandId: string;
  brandName: string;
  processId: string;
  processCode: string;
  brandProcessRuleId: string;
  status: "UNCOVERED" | "UNDERSTAFFED";
  minRequired: number;
  actualCount: number;
  recommendedBackups: BackupCandidate[];
}

interface ChangeImpactResponse {
  dryRun: boolean;
  newlyIntroduced: GeneratedConflict[];
  resolved: GeneratedConflict[];
  gapRecommendations: GapRecommendationItem[];
  preservedMultiResourceProcesses: Array<{
    date: string;
    brandName: string;
    processCode: string;
    actualCount: number;
    minRequired: number;
  }>;
  autoAssignedCount: number;
}

export default function ChangeHubPage() {
  const {
    bootstrap,
    rosterData,
    refreshAll,
    assignBackup,
    removeBackup,
    showToast,
  } = useApp();

  const [changeTab, setChangeTab] = useState<"EMPLOYEE" | "RULE">("EMPLOYEE");
  const [employeeId, setEmployeeId] = useState("emp-003");
  const [startDate, setStartDate] = useState("2026-12-15");
  const [endDate, setEndDate] = useState("2026-12-15");
  const [leaveType, setLeaveType] = useState<LeaveType>("UNAVAILABLE");
  const [reason, setReason] = useState("Unplanned absence");
  const [autoAssignBackups, setAutoAssignBackups] = useState(false);

  const [ruleId, setRuleId] = useState("rule-02-cs");
  const [operatingMode, setOperatingMode] =
    useState<OperatingMode>("365_DAYS");
  const [minStaffingDefault, setMinStaffingDefault] = useState(1);

  const [impact, setImpact] = useState<ChangeImpactResponse | null>(null);
  const [lastChange, setLastChange] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (!bootstrap) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading Change Hub...
      </div>
    );
  }

  const runChange = async (dryRun: boolean, overridePayload?: unknown) => {
    if (!rosterData?.roster) {
      showToast("error", "Generate a roster for the selected month first.");
      return;
    }
    setSubmitting(true);
    try {
      const change =
        overridePayload ??
        (changeTab === "EMPLOYEE"
          ? {
              type: "EMPLOYEE_UNAVAILABLE",
              employeeId,
              startDate,
              endDate,
              leaveType,
              reason,
              autoAssignBackups,
            }
          : {
              type: "BRAND_RULE_UPDATED",
              ruleId,
              operatingMode,
              minStaffingDefault,
              autoAssignBackups,
            });

      setLastChange(change);
      const res = await fetch(
        `/api/rosters/${rosterData.roster.id}/apply-change`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ change, dryRun }),
        }
      );
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Change evaluation failed");
      }
      const data = (await res.json()) as ChangeImpactResponse;
      setImpact(data);

      if (!dryRun) {
        await refreshAll();
        showToast(
          "success",
          data.autoAssignedCount > 0
            ? `Change applied cleanly with ${data.autoAssignedCount} targeted backup(s) assigned.`
            : "Change applied to roster without full regeneration."
        );
      }
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignFromImpact = async (
    targetRuleId: string,
    date: string,
    candEmployeeId: string
  ) => {
    if (!rosterData?.roster) return;
    const key = `${targetRuleId}::${date}::${candEmployeeId}`;
    setBusyKey(key);
    try {
      // If user clicked directly from a Dry Run / Demo preview, commit the change first
      if (impact?.dryRun && lastChange) {
        const commitRes = await fetch(
          `/api/rosters/${rosterData.roster.id}/apply-change`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ change: lastChange, dryRun: false }),
          }
        );
        if (!commitRes.ok) {
          const err = (await commitRes.json()) as { error?: string };
          throw new Error(err.error ?? "Failed to apply change before backup");
        }
        setImpact((prev) => (prev ? { ...prev, dryRun: false } : prev));
      }
      await assignBackup(targetRuleId, date, candEmployeeId);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Failed to assign");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveFromImpact = async (
    targetRuleId: string,
    date: string,
    candEmployeeId: string
  ) => {
    const key = `${targetRuleId}::${date}::${candEmployeeId}`;
    setBusyKey(key);
    try {
      await removeBackup(targetRuleId, date, candEmployeeId);
    } finally {
      setBusyKey(null);
    }
  };

  const triggerScenarioA = () => {
    setChangeTab("EMPLOYEE");
    setEmployeeId("emp-003");
    setStartDate("2026-12-15");
    setEndDate("2026-12-15");
    setLeaveType("UNAVAILABLE");
    setReason("Scenario A Demo: GlowHerb sole owner sudden sick leave");
    setAutoAssignBackups(false);
    void runChange(true, {
      type: "EMPLOYEE_UNAVAILABLE",
      employeeId: "emp-003",
      startDate: "2026-12-15",
      endDate: "2026-12-15",
      leaveType: "UNAVAILABLE",
      reason: "Scenario A Demo: GlowHerb sole owner sudden sick leave",
      autoAssignBackups: false,
    });
  };

  const triggerScenarioB = () => {
    setChangeTab("EMPLOYEE");
    setEmployeeId("emp-017");
    setStartDate("2026-12-14");
    setEndDate("2026-12-15");
    setLeaveType("UNAVAILABLE");
    setReason(
      "Scenario B Demo: 1 of 3 Kinetix Gear staff unavailable (Mon min=2 vs Tue min=1)"
    );
    setAutoAssignBackups(false);
    void runChange(true, {
      type: "EMPLOYEE_UNAVAILABLE",
      employeeId: "emp-017",
      startDate: "2026-12-14",
      endDate: "2026-12-15",
      leaveType: "UNAVAILABLE",
      reason:
        "Scenario B Demo: 1 of 3 Kinetix Gear staff unavailable (Mon min=2 vs Tue min=1)",
      autoAssignBackups: false,
    });
  };

  const canCommit = true;

  return (
    <div className="space-y-5">
      {/* Quick Scenario Walkthrough Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50/70 p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <GitBranch className="h-4 w-4 text-brand-600" />
            Post-Generation Change & Impact Hub
          </div>
          <p className="text-xs text-slate-600">
            Test or apply mid-month leaves, sudden unavailability, or brand rule
            updates without rebuilding the entire monthly roster.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={triggerScenarioA}
            className="flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 shadow-sm hover:bg-rose-50"
          >
            <Play className="h-3.5 w-3.5" />
            Demo Scenario A (Single-Owner Gap)
          </button>
          <button
            onClick={triggerScenarioB}
            className="flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50"
          >
            <Play className="h-3.5 w-3.5" />
            Demo Scenario B (1 of 3 Staff Unavailable)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Change Form */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
            <button
              onClick={() => setChangeTab("EMPLOYEE")}
              className={`rounded-md py-2 ${
                changeTab === "EMPLOYEE"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Employee Unavailability
            </button>
            <button
              onClick={() => setChangeTab("RULE")}
              className={`rounded-md py-2 ${
                changeTab === "RULE"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Brand Operating Rule
            </button>
          </div>

          {changeTab === "EMPLOYEE" ? (
            <div className="space-y-3 text-xs">
              <label className="block font-medium text-slate-700">
                Employee
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {bootstrap.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} · {emp.name} ({emp.roleType})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-medium text-slate-700">
                  Start Date
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  End Date
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block font-medium text-slate-700">
                Absence Type
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="UNAVAILABLE">Sudden Unavailability</option>
                  <option value="PLANNED_LEAVE">Approved Planned Leave</option>
                  <option value="COMP_OFF">Comp-Off Redemption</option>
                </select>
              </label>

              <label className="block font-medium text-slate-700">
                Reason
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <label className="block font-medium text-slate-700">
                Brand & Process Rule
                <select
                  value={ruleId}
                  onChange={(e) => setRuleId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {bootstrap.rules.map((r) => {
                    const b = bootstrap.brands.find((x) => x.id === r.brandId);
                    const p = bootstrap.processes.find(
                      (x) => x.id === r.processId
                    );
                    return (
                      <option key={r.id} value={r.id}>
                        {b?.name} — {p?.code} (currently {r.operatingMode})
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="block font-medium text-slate-700">
                New Operating Mode
                <select
                  value={operatingMode}
                  onChange={(e) =>
                    setOperatingMode(e.target.value as OperatingMode)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="365_DAYS">365 Days (Incl. Sun & PH)</option>
                  <option value="DAILY_EXCEPT_PH">
                    Daily Except Public Holidays
                  </option>
                  <option value="MON_SAT_EXCEPT_PH">
                    Mon–Sat Except Public Holidays
                  </option>
                </select>
              </label>

              <label className="block font-medium text-slate-700">
                New Minimum Daily Staffing
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={minStaffingDefault}
                  onChange={(e) => setMinStaffingDefault(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          <label className="mt-4 flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={autoAssignBackups}
              onChange={(e) => setAutoAssignBackups(e.target.checked)}
            />
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Auto-heal impacted gaps using top-ranked Floaters/Pod Leads
          </label>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              disabled={submitting}
              onClick={() => runChange(true)}
              className="flex-1 rounded-lg border border-brand-300 bg-brand-50 px-3 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-50"
            >
              {submitting ? "Evaluating..." : "Preview Impact (Dry Run)"}
            </button>
            {canCommit && (
              <button
                disabled={submitting}
                onClick={() => runChange(false)}
                className="flex-1 rounded-lg bg-brand-600 px-3 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
              >
                Apply Change to Roster
              </button>
            )}
          </div>
        </div>

        {/* Right: Impact Analysis Results */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
          <h3 className="text-sm font-bold text-slate-900">
            Incremental Impact Analysis
          </h3>

          {!impact ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-xs text-slate-500">
              Click <strong>Preview Impact (Dry Run)</strong> or one of the{" "}
              <strong>Scenario A / B</strong> demo buttons to inspect exact
              coverage diffs, preserved shared processes, and backup options.
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {/* Summary Strip */}
              {(() => {
                const liveGapRemaining = impact.dryRun
                  ? impact.gapRecommendations.length
                  : impact.gapRecommendations.filter((g) => {
                      const liveCov = rosterData?.coverageMatrix.find(
                        (c) =>
                          c.brandProcessRuleId === g.brandProcessRuleId &&
                          c.date === g.date
                      );
                      return (
                        !liveCov ||
                        liveCov.status === "UNCOVERED" ||
                        liveCov.status === "UNDERSTAFFED"
                      );
                    }).length;

                return (
                  <div className="grid grid-cols-3 gap-3">
                    <div
                      className={`rounded-lg p-3 ${
                        liveGapRemaining === 0 && !impact.dryRun
                          ? "bg-emerald-50"
                          : "bg-rose-50"
                      }`}
                    >
                      <div
                        className={`text-[11px] font-semibold ${
                          liveGapRemaining === 0 && !impact.dryRun
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        {impact.dryRun ? "New Conflicts" : "Open Gaps"}
                      </div>
                      <div
                        className={`text-xl font-bold ${
                          liveGapRemaining === 0 && !impact.dryRun
                            ? "text-emerald-900"
                            : "text-rose-900"
                        }`}
                      >
                        {impact.dryRun
                          ? impact.newlyIntroduced.length
                          : liveGapRemaining}
                      </div>
                    </div>
                    <div className="rounded-lg bg-emerald-50 p-3">
                      <div className="text-[11px] font-semibold text-emerald-700">
                        Preserved Processes
                      </div>
                      <div className="text-xl font-bold text-emerald-900">
                        {impact.preservedMultiResourceProcesses.length}
                      </div>
                    </div>
                    <div className="rounded-lg bg-teal-50 p-3">
                      <div className="text-[11px] font-semibold text-teal-700">
                        {impact.dryRun ? "Auto-Healed Slots" : "Backup Covered"}
                      </div>
                      <div className="text-xl font-bold text-teal-900">
                        {impact.dryRun
                          ? impact.autoAssignedCount
                          : impact.gapRecommendations.length - liveGapRemaining}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Preserved Multi-Resource Processes */}
              {impact.preservedMultiResourceProcesses.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 font-bold text-emerald-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Remaining Team Maintains Coverage On:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {impact.preservedMultiResourceProcesses.map((p, idx) => (
                      <span
                        key={idx}
                        className="rounded-md bg-white px-2.5 py-1 font-medium text-emerald-800 shadow-sm"
                      >
                        {p.date} · {p.brandName} ({p.processCode}):{" "}
                        {p.actualCount}/{p.minRequired}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Gap Recommendations */}
              {impact.gapRecommendations.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Flagged Coverage Gaps & Ranked Backup Resolutions
                  </div>
                  {impact.gapRecommendations.map((gap, idx) => {
                    const liveCov = !impact.dryRun
                      ? rosterData?.coverageMatrix.find(
                          (c) =>
                            c.brandProcessRuleId === gap.brandProcessRuleId &&
                            c.date === gap.date
                        )
                      : undefined;
                    const assignedBackupEntries = !impact.dryRun
                      ? (rosterData?.entries ?? []).filter(
                          (e) =>
                            e.date === gap.date &&
                            e.assignments.some(
                              (a) =>
                                a.brandProcessRuleId ===
                                  gap.brandProcessRuleId && a.isBackup
                            )
                        )
                      : [];
                    const assignedEmpIds = new Set(
                      assignedBackupEntries.map((e) => e.employeeId)
                    );
                    const actualCount = liveCov
                      ? liveCov.actualCount
                      : gap.actualCount;
                    const minRequired = liveCov
                      ? liveCov.minRequired
                      : gap.minRequired;
                    const isCovered =
                      !impact.dryRun &&
                      liveCov &&
                      (liveCov.status === "COVERED" ||
                        liveCov.status === "COVERED_BY_BACKUP");

                    return (
                      <div
                        key={`${gap.brandProcessRuleId}-${gap.date}-${idx}`}
                        className={`rounded-xl border p-3.5 transition ${
                          isCovered
                            ? "border-teal-300 bg-teal-50/50"
                            : "border-rose-200 bg-rose-50/40"
                        }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {gap.date} · {gap.brandName} ({gap.processCode}) —{" "}
                            <span
                              className={
                                isCovered ? "text-teal-700" : "text-rose-700"
                              }
                            >
                              {isCovered
                                ? `COVERED BY BACKUP (${actualCount}/${minRequired})`
                                : `${liveCov ? liveCov.status : gap.status} (${actualCount}/${minRequired})`}
                            </span>
                          </span>
                          {isCovered && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Backup Added
                            </span>
                          )}
                        </div>

                        {gap.recommendedBackups.length > 0 ? (
                          <div className="space-y-1.5">
                            {gap.recommendedBackups.map((cand) => {
                              const isAssigned = assignedEmpIds.has(
                                cand.employeeId
                              );
                              const actionKey = `${gap.brandProcessRuleId}::${gap.date}::${cand.employeeId}`;
                              const isBusy = busyKey === actionKey;

                              return (
                                <div
                                  key={cand.employeeId}
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 shadow-sm ${
                                    isAssigned
                                      ? "border border-teal-300 bg-teal-50"
                                      : "bg-white"
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-slate-900">
                                        {cand.employeeName}
                                      </span>
                                      <span className="text-slate-500">
                                        ({cand.roleType} · Score {cand.score})
                                      </span>
                                      {isAssigned && (
                                        <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                          Added ✓
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {cand.reasons.join(" · ")}
                                    </div>
                                  </div>

                                  {canCommit &&
                                    (isAssigned ? (
                                      <button
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleRemoveFromImpact(
                                            gap.brandProcessRuleId,
                                            gap.date,
                                            cand.employeeId
                                          )
                                        }
                                        className="flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        {isBusy
                                          ? "Removing..."
                                          : "Remove Backup"}
                                      </button>
                                    ) : (
                                      <button
                                        disabled={isBusy}
                                        onClick={() =>
                                          handleAssignFromImpact(
                                            gap.brandProcessRuleId,
                                            gap.date,
                                            cand.employeeId
                                          )
                                        }
                                        className="flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                                      >
                                        <UserPlus className="h-3.5 w-3.5" />
                                        {isBusy
                                          ? "Assigning..."
                                          : "Assign Backup"}
                                      </button>
                                    ))}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-rose-700">
                            No eligible backup candidate available on {gap.date}.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  Zero remaining coverage gaps for this change!
                </div>
              )}

              {/* Newly Introduced Conflicts */}
              {impact.newlyIntroduced.length > 0 && (
                <div className="space-y-1 rounded-xl border border-slate-200 p-3.5">
                  <div className="font-bold text-slate-800">
                    Detailed Conflict Diff (+{impact.newlyIntroduced.length})
                  </div>
                  {impact.newlyIntroduced.map((c, i) => (
                    <div key={i} className="text-slate-700">
                      • [{c.code}] {c.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
