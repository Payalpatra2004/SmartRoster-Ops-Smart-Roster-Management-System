"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  Download,
  Sparkles,
} from "lucide-react";
import type { EmployeeData, GeneratedRosterEntry } from "@/lib/engine/types";
import { useApp } from "@/components/AppContext";
import { ConflictInspector } from "@/components/roster/ConflictInspector";
import { EditCellDrawer } from "@/components/roster/EditCellDrawer";
import {
  RosterViews,
  type RosterViewTab,
} from "@/components/roster/RosterViews";

export default function RosterWorkspacePage() {
  const {
    year,
    month,
    bootstrap,
    rosterData,
    loading,
    generateRoster,
    publishRoster,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<RosterViewTab>("brand");
  const [selectedCell, setSelectedCell] = useState<{
    employee: EmployeeData;
    entry: GeneratedRosterEntry;
  } | null>(null);

  const handlePublish = async () => {
    const res = await publishRoster(false);
    if (!res.ok && res.hardErrorCount) {
      const confirmed = window.confirm(
        `${res.hardErrorCount} hard conflict(s) remain. Click OK to publish anyway with known gaps, or Cancel to resolve them first.`
      );
      if (confirmed) {
        await publishRoster(true);
      } else {
        showToast("info", "Publish cancelled—resolve remaining conflicts first.");
      }
    }
  };

  if (loading && !bootstrap) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Loading SmartRoster workspace...
      </div>
    );
  }

  const coverageOperating =
    rosterData?.coverageMatrix.filter((c) => c.operating) ?? [];
  const coveredCount = coverageOperating.filter(
    (c) => c.status === "COVERED" || c.status === "COVERED_BY_BACKUP"
  ).length;
  const coveragePct =
    coverageOperating.length > 0
      ? Math.round((coveredCount / coverageOperating.length) * 100)
      : 0;
  const backupCoveredDays = coverageOperating.filter(
    (c) => c.status === "COVERED_BY_BACKUP"
  ).length;
  const hardErrors =
    rosterData?.conflicts.filter((c) => c.severity === "ERROR").length ?? 0;

  return (
    <div className="space-y-4">
      {/* Clean Operational Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Operations Scope
            </div>
            <div className="text-base font-bold text-slate-900">
              {bootstrap?.employees.length ?? 0} Staff ·{" "}
              {bootstrap?.brands.length ?? 0} Brands
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Required Coverage
            </div>
            <div className="text-base font-bold text-slate-900">
              {rosterData?.roster ? `${coveragePct}%` : "Not Generated"}{" "}
              {backupCoveredDays > 0 && (
                <span className="text-xs font-medium text-teal-700">
                  ({backupCoveredDays} backup-covered)
                </span>
              )}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Roster Status
            </div>
            <div
              className={`flex items-center gap-1 text-sm font-bold ${
                hardErrors > 0 ? "text-rose-700" : "text-emerald-700"
              }`}
            >
              {hardErrors > 0 ? (
                <>
                  <AlertTriangle className="h-4 w-4" />
                  {hardErrors} Issue(s) Need Attention
                </>
              ) : rosterData?.roster ? (
                <>
                  <CheckCircle className="h-4 w-4" />
                  Valid & Ready
                </>
              ) : (
                "—"
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => generateRoster(true)}
            className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Solve Roster
          </button>

          <button
            onClick={() => generateRoster(false)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            title="Generate using only dedicated primary owners so raw coverage gaps are exposed"
          >
            Test Strict (No Backups)
          </button>

          {rosterData?.roster && (
            <>
              <a
                href={`/api/rosters/${rosterData.roster.id}/export?view=company`}
                className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
              <button
                onClick={handlePublish}
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                Publish
              </button>
            </>
          )}
        </div>
      </div>

      {!rosterData?.roster ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <h2 className="text-base font-bold text-slate-900">
            No roster generated yet for {year}-{String(month).padStart(2, "0")}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            Click <strong>Auto-Solve Roster</strong> above to generate a valid
            monthly schedule across all 30 employees and 15 brands.
          </p>
        </div>
      ) : (
        <>
          {/* Problem-First Conflict & Resolution Inspector */}
          <ConflictInspector />

          {/* 5 Stakeholder Views */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {(
                [
                  { id: "brand", label: "Brand Coverage" },
                  { id: "company", label: "Team Schedule" },
                  { id: "pod", label: "By Pod" },
                  { id: "process", label: "By Process" },
                  { id: "employee", label: "By Employee" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-500">
              Click any employee cell in Team Schedule or By Employee to edit or
              swap offs with live impact preview.
            </div>
          </div>

          <RosterViews
            activeTab={activeTab}
            onSelectCell={(employee, entry) =>
              setSelectedCell({ employee, entry })
            }
          />
        </>
      )}

      {selectedCell && (
        <EditCellDrawer
          employee={selectedCell.employee}
          entry={selectedCell.entry}
          onClose={() => setSelectedCell(null)}
        />
      )}
    </div>
  );
}
