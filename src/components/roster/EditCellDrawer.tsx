"use client";

import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeftRight, CheckCircle2, ShieldAlert, X } from "lucide-react";
import type {
  DayStatus,
  EmployeeData,
  GeneratedConflict,
  GeneratedRosterEntry,
} from "@/lib/engine/types";
import { useApp } from "../AppContext";
import { STATUS_META } from "./statusStyles";

interface EditCellDrawerProps {
  employee: EmployeeData;
  entry: GeneratedRosterEntry;
  onClose: () => void;
}

interface PreviewResponse {
  beforeErrors: number;
  afterErrors: number;
  newlyIntroduced: GeneratedConflict[];
  resolved: GeneratedConflict[];
}

export function EditCellDrawer({
  employee,
  entry,
  onClose,
}: EditCellDrawerProps) {
  const { bootstrap, rosterData, refreshAll, removeBackup, showToast } = useApp();
  const [mode, setMode] = useState<"STATUS" | "BACKUP" | "SWAP">("STATUS");
  const [dayStatus, setDayStatus] = useState<DayStatus>(entry.dayStatus);
  const [notes, setNotes] = useState(entry.notes ?? "");
  const [backupRuleId, setBackupRuleId] = useState(
    bootstrap?.rules[0]?.id ?? ""
  );
  const [swapPeerId, setSwapPeerId] = useState("");
  const [swapPeerDate, setSwapPeerDate] = useState(entry.date);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const rosterId = rosterData?.roster?.id;

  const peerCandidates =
    bootstrap?.employees.filter(
      (e) => e.id !== employee.id && e.podId === employee.podId && e.isActive
    ) ?? [];

  useEffect(() => {
    if (peerCandidates.length > 0 && !swapPeerId) {
      setSwapPeerId(peerCandidates[0].id);
    }
  }, [peerCandidates, swapPeerId]);

  const buildActionPayload = () => {
    if (mode === "STATUS") {
      return {
        type: "UPDATE_STATUS" as const,
        employeeId: employee.id,
        date: entry.date,
        dayStatus,
        notes: notes || null,
      };
    }
    if (mode === "BACKUP") {
      return {
        type: "ASSIGN_BACKUP" as const,
        backupEmployeeId: employee.id,
        brandProcessRuleId: backupRuleId,
        date: entry.date,
      };
    }
    return {
      type: "SWAP_WEEKLY_OFF" as const,
      employeeAId: employee.id,
      dateA: entry.date,
      employeeBId: swapPeerId,
      dateB: swapPeerDate,
    };
  };

  useEffect(() => {
    if (!rosterId) return;
    const action = buildActionPayload();
    if (mode === "SWAP" && (!swapPeerId || !swapPeerDate)) return;
    if (mode === "BACKUP" && !backupRuleId) return;

    let cancelled = false;
    setPreviewing(true);
    fetch(`/api/rosters/${rosterId}/preview-edit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PreviewResponse | null) => {
        if (!cancelled && data) setPreview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPreviewing(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, dayStatus, backupRuleId, swapPeerId, swapPeerDate, rosterId]);

  const handleCommit = async () => {
    if (!rosterId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/rosters/${rosterId}/entries`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildActionPayload()),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Failed to save edit");
      }
      await refreshAll();
      showToast("success", `Updated ${employee.name} on ${entry.date}.`);
      onClose();
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const currentLoad = entry.assignments.reduce(
    (sum, a) => sum + a.capacityWeight,
    0
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {employee.name}{" "}
              <span className="text-xs font-medium text-slate-500">
                ({employee.employeeCode})
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {entry.date} · {employee.roleType} · {employee.defaultShift} Shift
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current Schedule
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  STATUS_META[entry.dayStatus].badgeClass
                }`}
              >
                {STATUS_META[entry.dayStatus].label}
              </span>
            </div>
            {entry.assignments.length > 0 ? (
              <div className="space-y-1.5">
                {entry.assignments.map((a, idx) => (
                  <div
                    key={`${a.brandProcessRuleId}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs shadow-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {a.brandName} ({a.processCode})
                      {a.isBackup && (
                        <span className="ml-1.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                          BACKUP
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">
                        {a.shiftSlot} · {Math.round(a.capacityWeight * 100)}% load
                      </span>
                      {a.isBackup && (
                        <button
                          onClick={async () => {
                            await removeBackup(
                              a.brandProcessRuleId,
                              entry.date,
                              employee.id
                            );
                            onClose();
                          }}
                          className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <div className="pt-1 text-right text-[11px] font-medium text-slate-600">
                  Total Load: {Math.round(currentLoad * 100)}% /{" "}
                  {Math.round(employee.dailyCapacity * 100)}%
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No active brand/process assignments on this date.
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
            <button
              onClick={() => setMode("STATUS")}
              className={`rounded-md py-1.5 ${
                mode === "STATUS"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Change Status
            </button>
            <button
              onClick={() => setMode("BACKUP")}
              className={`rounded-md py-1.5 ${
                mode === "BACKUP"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Add Backup Duty
            </button>
            <button
              onClick={() => setMode("SWAP")}
              className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                mode === "SWAP"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <ArrowLeftRight className="h-3 w-3" />
              Swap Off
            </button>
          </div>

          {mode === "STATUS" && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                New Day Status
                <select
                  value={dayStatus}
                  onChange={(e) => setDayStatus(e.target.value as DayStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="WORKING">Working (Restore Primary)</option>
                  <option value="WEEKLY_OFF">Weekly Off</option>
                  <option value="PLANNED_LEAVE">Planned Leave</option>
                  <option value="COMP_OFF">Comp-Off</option>
                  <option value="UNAVAILABLE">Unavailable</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Manager Note (optional)
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reason for manual override..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          {mode === "BACKUP" && bootstrap && (
            <label className="block text-xs font-medium text-slate-700">
              Assign Backup Coverage For Brand Process
              <select
                value={backupRuleId}
                onChange={(e) => setBackupRuleId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {bootstrap.rules.map((r) => {
                  const b = bootstrap.brands.find((x) => x.id === r.brandId);
                  const p = bootstrap.processes.find(
                    (x) => x.id === r.processId
                  );
                  return (
                    <option key={r.id} value={r.id}>
                      {b?.name} — {p?.code} ({r.shiftSlot})
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          {mode === "SWAP" && (
            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-700">
                Swap Schedule With Pod Peer
                <select
                  value={swapPeerId}
                  onChange={(e) => setSwapPeerId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {peerCandidates.map((peer) => (
                    <option key={peer.id} value={peer.id}>
                      {peer.name} ({peer.roleType})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Peer Date
                <input
                  type="date"
                  value={swapPeerDate}
                  onChange={(e) => setSwapPeerDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Impact Preview
              </span>
              {previewing && (
                <span className="text-[11px] text-brand-600">Checking...</span>
              )}
            </div>

            {preview && (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-4">
                  <span>
                    Errors:{" "}
                    <strong>
                      {preview.beforeErrors} → {preview.afterErrors}
                    </strong>
                  </span>
                  <span className="text-emerald-700">
                    Resolved: <strong>{preview.resolved.length}</strong>
                  </span>
                  <span className="text-rose-700">
                    New: <strong>{preview.newlyIntroduced.length}</strong>
                  </span>
                </div>

                {preview.resolved.length > 0 && (
                  <div className="space-y-1 rounded-lg bg-emerald-50 p-2 text-emerald-800">
                    <div className="flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolved Issues
                    </div>
                    {preview.resolved.slice(0, 3).map((c, i) => (
                      <div key={i}>• {c.message}</div>
                    ))}
                  </div>
                )}

                {preview.newlyIntroduced.length > 0 ? (
                  <div className="space-y-1 rounded-lg bg-rose-50 p-2 text-rose-800">
                    <div className="flex items-center gap-1 font-semibold">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      New Issues Created
                    </div>
                    {preview.newlyIntroduced.slice(0, 4).map((c, i) => (
                      <div key={i}>
                        • [{c.severity}] {c.message}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <AlertCircle className="h-3.5 w-3.5" />
                    No new conflicts introduced by this change.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={handleCommit}
            disabled={saving}
            className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Change"}
          </button>
        </div>
      </div>
    </div>
  );
}
