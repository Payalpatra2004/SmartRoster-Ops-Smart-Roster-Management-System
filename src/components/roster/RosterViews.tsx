"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Layers,
  Search,
  User,
  Users,
} from "lucide-react";
import { getMonthDates } from "@/lib/engine/calendar";
import type {
  DailyRuleCoverage,
  EmployeeData,
  GeneratedRosterEntry,
} from "@/lib/engine/types";
import { useApp } from "../AppContext";
import {
  COVERAGE_META,
  isSunday,
  shortWeekday,
  STATUS_META,
} from "./statusStyles";

export type RosterViewTab =
  | "brand"
  | "company"
  | "pod"
  | "process"
  | "employee";

interface BrandCellHoverInfo {
  x: number;
  y: number;
  placeBelow: boolean;
  title: string;
  statusLabel: string;
  statusClass: string;
  working: Array<{ name: string; isBackup: boolean }>;
  offOwners: Array<{ name: string; reason: string }>;
  quickAssignText?: string;
}

interface EmpCellHoverInfo {
  x: number;
  y: number;
  placeBelow: boolean;
  title: string;
  statusLabel: string;
  statusClass: string;
  assignments: GeneratedRosterEntry["assignments"];
  notes?: string | null;
}

function computePopoverPos(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const halfW = 136;
  const x = Math.max(
    halfW + 8,
    Math.min(rect.left + rect.width / 2, window.innerWidth - halfW - 8)
  );
  const placeBelow = rect.top < 180;
  return {
    x,
    y: placeBelow ? rect.bottom + 8 : rect.top - 8,
    placeBelow,
  };
}

interface RosterViewsProps {
  activeTab: RosterViewTab;
  onSelectCell: (employee: EmployeeData, entry: GeneratedRosterEntry) => void;
}

function DateHeaderCells({ monthDates }: { monthDates: string[] }) {
  return (
    <>
      {monthDates.map((d) => {
        const sun = isSunday(d);
        return (
          <th
            key={d}
            className={`min-w-[36px] border-r border-slate-100 px-1 py-1.5 text-center font-medium ${
              sun ? "bg-rose-50/70 text-rose-700" : ""
            }`}
          >
            <div className="font-bold">{d.slice(8)}</div>
            <div className="text-[9px] uppercase">{shortWeekday(d)}</div>
          </th>
        );
      })}
    </>
  );
}

function EmployeeMatrixTable({
  employees,
  monthDates,
  entryMap,
  coverageByDate,
  onSelectCell,
}: {
  employees: EmployeeData[];
  monthDates: string[];
  entryMap: Map<string, GeneratedRosterEntry>;
  coverageByDate: Map<string, { operating: number; gaps: number }>;
  onSelectCell: (employee: EmployeeData, entry: GeneratedRosterEntry) => void;
}) {
  const { bootstrap } = useApp();
  const [hoveredEmpCell, setHoveredEmpCell] = useState<EmpCellHoverInfo | null>(
    null
  );
  const podMap = new Map(bootstrap?.pods.map((p) => [p.id, p.name]) ?? []);

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <th className="sticky left-0 z-20 min-w-[205px] border-r border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold">
              Employee
            </th>
            <DateHeaderCells monthDates={monthDates} />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {employees.map((emp) => {
            const compOffBal = bootstrap?.compOffBalances[emp.id] ?? 0;
            return (
              <tr key={emp.id} className="hover:bg-slate-50/60">
                <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {emp.name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {podMap.get(emp.podId)} · {emp.defaultShift}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          emp.roleType === "POD_LEAD"
                            ? "bg-indigo-100 text-indigo-800"
                            : emp.roleType === "FLOATER"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {emp.roleType === "POD_LEAD"
                          ? "LEAD"
                          : emp.roleType === "FLOATER"
                          ? "FLOATER"
                          : "SPEC"}
                      </span>
                      {compOffBal > 0 && (
                        <span className="text-[9px] font-medium text-sky-700">
                          CO: +{compOffBal}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                {monthDates.map((d) => {
                  const entry = entryMap.get(`${emp.id}::${d}`);
                  if (!entry) {
                    return (
                      <td
                        key={d}
                        className="border-r border-slate-100 text-center text-slate-300"
                      >
                        —
                      </td>
                    );
                  }
                  const meta = STATUS_META[entry.dayStatus];
                  const brandCodes = Array.from(
                    new Set(entry.assignments.map((a) => a.brandCode))
                  );
                  const display =
                    entry.dayStatus === "WORKING" && brandCodes.length > 0
                      ? brandCodes.length === 1
                        ? brandCodes[0].slice(0, 4)
                        : `${brandCodes.length}BR`
                      : meta.short;

                  return (
                    <td
                      key={d}
                      onMouseEnter={(e) => {
                        const pos = computePopoverPos(e.currentTarget);
                        setHoveredEmpCell({
                          ...pos,
                          title: `${emp.name} (${d.slice(5)} ${shortWeekday(d)})`,
                          statusLabel: meta.label,
                          statusClass: meta.badgeClass,
                          assignments: entry.assignments,
                          notes: entry.notes,
                        });
                      }}
                      onMouseLeave={() => setHoveredEmpCell(null)}
                      className={`border-r border-slate-100 p-0.5 text-center ${
                        isSunday(d) ? "bg-rose-50/30" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setHoveredEmpCell(null);
                          onSelectCell(emp, entry);
                        }}
                        className={`w-full rounded py-1 text-[10px] font-semibold transition ${
                          meta.cellClass
                        } ${entry.isManualOverride ? "underline decoration-dotted" : ""}`}
                      >
                        {display}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
            <td className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              Daily Brand Coverage
            </td>
            {monthDates.map((d) => {
              const summary = coverageByDate.get(d) ?? { operating: 0, gaps: 0 };
              return (
                <td
                  key={d}
                  className={`border-r border-slate-100 px-1 py-2 text-center text-[10px] ${
                    summary.gaps > 0
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {summary.gaps > 0 ? `-${summary.gaps}` : "OK"}
                </td>
              );
            })}
          </tr>
        </tfoot>
      </table>
      {hoveredEmpCell && (
        <div
          style={{ left: hoveredEmpCell.x, top: hoveredEmpCell.y }}
          className={`pointer-events-none fixed z-50 w-[268px] -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 text-left text-[11px] shadow-xl ${
            hoveredEmpCell.placeBelow ? "" : "-translate-y-full"
          }`}
        >
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <div className="font-bold text-slate-900">
              {hoveredEmpCell.title}
            </div>
            <span
              className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${hoveredEmpCell.statusClass}`}
            >
              {hoveredEmpCell.statusLabel}
            </span>
          </div>
          {hoveredEmpCell.assignments.length > 0 ? (
            <div className="space-y-1">
              {hoveredEmpCell.assignments.map((a, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-slate-800"
                >
                  <span className="font-medium">
                    • {a.brandName} ({a.processCode})
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                      a.isBackup
                        ? "bg-teal-100 text-teal-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {a.isBackup ? "Backup" : "Primary"}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-slate-600">
              {hoveredEmpCell.notes || "No brand duties scheduled."}
            </div>
          )}
          <div className="mt-1.5 text-[10px] text-slate-400">
            Click cell to edit or swap weekly off
          </div>
        </div>
      )}
    </div>
  );
}

export function RosterViews({ activeTab, onSelectCell }: RosterViewsProps) {
  const {
    year,
    month,
    bootstrap,
    rosterData,
    selectedEmployeeId,
    setSelectedEmployeeId,
    assignBackup,
  } = useApp();

  const [podFilter, setPodFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState<
    "ALL" | "GAPS" | "SINGLE" | "MULTI"
  >("ALL");
  const [processFilter, setProcessFilter] = useState("ALL");
  const [hoveredCell, setHoveredCell] = useState<BrandCellHoverInfo | null>(null);

  const monthDates = useMemo(() => getMonthDates(year, month), [year, month]);

  const entryMap = useMemo(() => {
    const map = new Map<string, GeneratedRosterEntry>();
    for (const e of rosterData?.entries ?? []) {
      map.set(`${e.employeeId}::${e.date}`, e);
    }
    return map;
  }, [rosterData]);

  const coverageByDate = useMemo(() => {
    const map = new Map<string, { operating: number; gaps: number }>();
    for (const c of rosterData?.coverageMatrix ?? []) {
      const cur = map.get(c.date) ?? { operating: 0, gaps: 0 };
      if (c.operating) cur.operating++;
      if (c.status === "UNCOVERED" || c.status === "UNDERSTAFFED") cur.gaps++;
      map.set(c.date, cur);
    }
    return map;
  }, [rosterData]);

  if (!bootstrap || !rosterData?.roster) {
    return null;
  }

  const activeEmployees = bootstrap.employees.filter((e) => e.isActive);

  // 1. BRAND-WISE VIEW (Coverage Problem Center-Stage)
  if (activeTab === "brand") {
    const covByRuleDate = new Map<string, DailyRuleCoverage>();
    for (const c of rosterData.coverageMatrix) {
      covByRuleDate.set(`${c.brandProcessRuleId}::${c.date}`, c);
    }

    const empMap = new Map(bootstrap.employees.map((e) => [e.id, e]));
    const procMap = new Map(bootstrap.processes.map((p) => [p.id, p]));

    const brandCards = bootstrap.brands
      .map((brand) => {
        const brandRules = bootstrap.rules.filter(
          (r) => r.brandId === brand.id
        );
        const ruleIds = new Set(brandRules.map((r) => r.id));
        const primaryEmpIds = Array.from(
          new Set(
            bootstrap.allocations
              .filter((a) => a.isPrimary && ruleIds.has(a.brandProcessRuleId))
              .map((a) => a.employeeId)
          )
        );
        const isSingle = primaryEmpIds.length <= 1;
        const gapCount = rosterData.coverageMatrix.filter(
          (c) =>
            c.brandId === brand.id &&
            (c.status === "UNCOVERED" || c.status === "UNDERSTAFFED")
        ).length;

        return { brand, brandRules, primaryEmpIds, isSingle, gapCount };
      })
      .filter((item) => {
        if (brandFilter === "GAPS") return item.gapCount > 0;
        if (brandFilter === "SINGLE") return item.isSingle;
        if (brandFilter === "MULTI") return !item.isSingle;
        return true;
      });

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: "ALL", label: `All Brands (${bootstrap.brands.length})` },
                { id: "GAPS", label: "With Gaps Only" },
                { id: "SINGLE", label: "Single-Owner (12)" },
                { id: "MULTI", label: "Multi-Staff (3)" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setBrandFilter(f.id)}
                className={`rounded-lg border px-3 py-1.5 font-medium transition ${
                  brandFilter === f.id
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
              1/1 = Covered
            </span>
            <span className="rounded bg-teal-100 px-2 py-0.5 font-semibold text-teal-800">
              Teal = Backup Covered
            </span>
            <span className="rounded bg-rose-200 px-2 py-0.5 font-semibold text-rose-900">
              0/1 = Gap (Click to Fix)
            </span>
          </div>
        </div>

        {brandCards.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            No brands match this filter.
          </div>
        ) : (
          brandCards.map(({ brand, brandRules, primaryEmpIds, isSingle, gapCount }) => (
            <div
              key={brand.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 text-brand-600" />
                  <span className="text-sm font-bold text-slate-900">
                    {brand.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSingle
                        ? "bg-amber-100 text-amber-800"
                        : "bg-indigo-100 text-indigo-800"
                    }`}
                  >
                    {isSingle
                      ? "Single-Resource"
                      : `Multi-Resource (${primaryEmpIds.length})`}
                  </span>
                  {gapCount > 0 && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                      {gapCount} Gap Day(s)
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600">
                  Team:{" "}
                  <strong>
                    {primaryEmpIds
                      .map((id) => empMap.get(id)?.name ?? id)
                      .join(", ") || "None"}
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-slate-500">
                      <th className="sticky left-0 z-10 min-w-[200px] border-r border-slate-200 bg-white px-3 py-1.5 text-left font-semibold">
                        Process · Operating Rule
                      </th>
                      <DateHeaderCells monthDates={monthDates} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {brandRules.map((rule) => {
                      const proc = procMap.get(rule.processId);
                      return (
                        <tr key={rule.id}>
                          <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2">
                            <div className="font-semibold text-slate-900">
                              {proc?.code} · {rule.shiftSlot}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {rule.operatingMode.replaceAll("_", " ")} (Min{" "}
                              {rule.minStaffingDefault})
                            </div>
                          </td>
                          {monthDates.map((d) => {
                            const cov = covByRuleDate.get(`${rule.id}::${d}`);
                            if (!cov) return <td key={d} />;
                            const meta = COVERAGE_META[cov.status];
                            const topBackup =
                              rosterData.backupHints[`${rule.id}::${d}`]?.[0];
                            const canQuickAssign =
                              (cov.status === "UNCOVERED" ||
                                cov.status === "UNDERSTAFFED") &&
                              topBackup;

                            const working = cov.workingEmployeeIds.map((empId) => {
                              const emp = empMap.get(empId);
                              const entry = entryMap.get(`${empId}::${d}`);
                              const assign = entry?.assignments.find(
                                (a) => a.brandProcessRuleId === rule.id
                              );
                              return {
                                name: emp?.name ?? empId,
                                isBackup: Boolean(assign?.isBackup),
                              };
                            });

                            const workingSet = new Set(cov.workingEmployeeIds);
                            const rulePrimaryIds = bootstrap.allocations
                              .filter(
                                (a) => a.isPrimary && a.brandProcessRuleId === rule.id
                              )
                              .map((a) => a.employeeId);
                            const offOwners = rulePrimaryIds
                              .filter((empId) => !workingSet.has(empId))
                              .map((empId) => {
                                const emp = empMap.get(empId);
                                const entry = entryMap.get(`${empId}::${d}`);
                                const reason = entry
                                  ? STATUS_META[entry.dayStatus].label
                                  : "Off";
                                return {
                                  name: emp?.name ?? empId,
                                  reason,
                                };
                              });

                            const statusSummary = cov.operating
                              ? `${meta.label} (${cov.actualCount}/${cov.minRequired})`
                              : "Closed";

                            return (
                              <td
                                key={d}
                                onMouseEnter={(e) => {
                                  const pos = computePopoverPos(e.currentTarget);
                                  setHoveredCell({
                                    ...pos,
                                    title: `${cov.brandName} · ${cov.processCode} (${d.slice(5)} ${shortWeekday(d)})`,
                                    statusLabel: statusSummary,
                                    statusClass: meta.cellClass,
                                    working,
                                    offOwners,
                                    quickAssignText:
                                      canQuickAssign && topBackup
                                        ? `Click to assign ${topBackup.employeeName} (Backup)`
                                        : undefined,
                                  });
                                }}
                                onMouseLeave={() => setHoveredCell(null)}
                                className="border-r border-slate-100 p-0.5 text-center"
                              >
                                <button
                                  type="button"
                                  aria-disabled={!canQuickAssign}
                                  aria-label={`${cov.brandName} ${cov.processCode} ${d}: ${statusSummary}`}
                                  onClick={() => {
                                    if (canQuickAssign && topBackup) {
                                      setHoveredCell(null);
                                      void assignBackup(
                                        rule.id,
                                        d,
                                        topBackup.employeeId
                                      );
                                    }
                                  }}
                                  className={`w-full rounded py-1 text-[10px] ${
                                    meta.cellClass
                                  } ${
                                    canQuickAssign
                                      ? "cursor-pointer hover:ring-2 hover:ring-teal-500"
                                      : "cursor-default"
                                  }`}
                                >
                                  {cov.operating
                                    ? `${cov.actualCount}/${cov.minRequired}`
                                    : "—"}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}

        {hoveredCell && (
          <div
            style={{ left: hoveredCell.x, top: hoveredCell.y }}
            className={`pointer-events-none fixed z-50 w-[272px] -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 text-left text-[11px] shadow-xl ${
              hoveredCell.placeBelow ? "" : "-translate-y-full"
            }`}
          >
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <div className="font-bold text-slate-900">{hoveredCell.title}</div>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${hoveredCell.statusClass}`}
              >
                {hoveredCell.statusLabel}
              </span>
            </div>

            {hoveredCell.working.length > 0 ? (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Working
                </div>
                {hoveredCell.working.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-slate-800"
                  >
                    <span className="font-medium">• {w.name}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                        w.isBackup
                          ? "bg-teal-100 text-teal-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {w.isBackup ? "Backup" : "Primary"}
                    </span>
                  </div>
                ))}
              </div>
            ) : hoveredCell.statusLabel !== "Closed" ? (
              <div className="text-rose-700 font-medium">
                No one working on this process.
              </div>
            ) : null}

            {hoveredCell.offOwners.length > 0 && (
              <div className="mt-2 border-t border-slate-100 pt-1.5 space-y-0.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Off / Unavailable
                </div>
                {hoveredCell.offOwners.map((o, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-slate-600"
                  >
                    <span>• {o.name}</span>
                    <span className="text-[10px] text-slate-500">{o.reason}</span>
                  </div>
                ))}
              </div>
            )}

            {hoveredCell.quickAssignText && (
              <div className="mt-2 rounded-md bg-teal-50 px-2 py-1 text-[10px] font-semibold text-teal-800">
                {hoveredCell.quickAssignText}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // 2. COMPANY-WIDE VIEW
  if (activeTab === "company") {
    const filteredEmployees = activeEmployees.filter((emp) => {
      if (podFilter !== "ALL" && emp.podId !== podFilter) return false;
      if (
        search &&
        !emp.name.toLowerCase().includes(search.toLowerCase()) &&
        !emp.employeeCode.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter employee..."
                className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-brand-500"
              />
            </div>
            <select
              value={podFilter}
              onChange={(e) => setPodFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="ALL">All Operational Pods (30 Staff)</option>
              {bootstrap.pods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            {(
              [
                "WORKING",
                "BACKUP_COVER",
                "WEEKLY_OFF",
                "PUBLIC_HOLIDAY",
                "PLANNED_LEAVE",
                "COMP_OFF",
              ] as const
            ).map((st) => (
              <span
                key={st}
                className={`rounded border px-1.5 py-0.5 font-semibold ${STATUS_META[st].badgeClass}`}
              >
                {STATUS_META[st].short} = {STATUS_META[st].label}
              </span>
            ))}
          </div>
        </div>

        <EmployeeMatrixTable
          employees={filteredEmployees}
          monthDates={monthDates}
          entryMap={entryMap}
          coverageByDate={coverageByDate}
          onSelectCell={onSelectCell}
        />
      </div>
    );
  }

  // 3. POD-WISE VIEW
  if (activeTab === "pod") {
    return (
      <div className="space-y-5">
        {bootstrap.pods.map((pod) => {
          const podEmployees = activeEmployees.filter((e) => e.podId === pod.id);
          const lead = bootstrap.employees.find(
            (e) => e.id === pod.leadEmployeeId
          );
          const podBrandIds = new Set(
            bootstrap.brands.filter((b) => b.podId === pod.id).map((b) => b.id)
          );
          const podCov = rosterData.coverageMatrix.filter(
            (c) => podBrandIds.has(c.brandId) && c.operating
          );
          const podGaps = podCov.filter(
            (c) => c.status === "UNCOVERED" || c.status === "UNDERSTAFFED"
          ).length;
          const compliance =
            podCov.length > 0
              ? Math.round(((podCov.length - podGaps) / podCov.length) * 100)
              : 100;

          return (
            <div key={pod.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-brand-600" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {pod.name}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        — {pod.description}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pod Lead: <strong>{lead?.name ?? "Unassigned"}</strong> ·{" "}
                      {podEmployees.length} Members · {podBrandIds.size} Brands
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    podGaps > 0
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {compliance}% Coverage ({podGaps} Gap Days)
                </span>
              </div>

              <EmployeeMatrixTable
                employees={podEmployees}
                monthDates={monthDates}
                entryMap={entryMap}
                coverageByDate={coverageByDate}
                onSelectCell={onSelectCell}
              />
            </div>
          );
        })}
      </div>
    );
  }

  // 4. PROCESS-WISE VIEW
  if (activeTab === "process") {
    const processes = bootstrap.processes.filter((p) =>
      processFilter === "ALL" ? true : p.id === processFilter
    );

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-brand-600" />
          <select
            value={processFilter}
            onChange={(e) => setProcessFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="ALL">All Processes</option>
            {bootstrap.processes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>

        {processes.map((proc) => {
          const procCov = rosterData.coverageMatrix.filter(
            (c) => c.processId === proc.id
          );
          const procRuleIds = new Set(
            bootstrap.rules
              .filter((r) => r.processId === proc.id)
              .map((r) => r.id)
          );
          const procEmpIds = new Set(
            bootstrap.allocations
              .filter((a) => procRuleIds.has(a.brandProcessRuleId))
              .map((a) => a.employeeId)
          );

          return (
            <div
              key={proc.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div>
                  <span className="text-sm font-bold text-slate-900">
                    {proc.code} — {proc.name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    ({procRuleIds.size} brand streams · {procEmpIds.size}{" "}
                    allocated specialists)
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-slate-500">
                      <th className="sticky left-0 z-10 min-w-[190px] border-r border-slate-200 bg-white px-3 py-1.5 text-left font-semibold">
                        Metric
                      </th>
                      <DateHeaderCells monthDates={monthDates} />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2 font-medium text-slate-700">
                        Active / Required Staff
                      </td>
                      {monthDates.map((d) => {
                        const dayItems = procCov.filter(
                          (c) => c.date === d && c.operating
                        );
                        const req = dayItems.reduce(
                          (s, c) => s + c.minRequired,
                          0
                        );
                        const act = dayItems.reduce(
                          (s, c) => s + c.actualCount,
                          0
                        );
                        const hasGap = dayItems.some(
                          (c) =>
                            c.status === "UNCOVERED" ||
                            c.status === "UNDERSTAFFED"
                        );
                        return (
                          <td
                            key={d}
                            className={`border-r border-slate-100 px-1 py-2 text-center font-semibold ${
                              hasGap
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {act}/{req}
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // 5. EMPLOYEE-WISE VIEW
  const targetEmp =
    bootstrap.employees.find((e) => e.id === selectedEmployeeId) ??
    activeEmployees[0];
  const empEntries = monthDates
    .map((d) => entryMap.get(`${targetEmp.id}::${d}`))
    .filter((x): x is GeneratedRosterEntry => Boolean(x));

  const counts = {
    working: empEntries.filter(
      (e) => e.dayStatus === "WORKING" || e.dayStatus === "BACKUP_COVER"
    ).length,
    weeklyOff: empEntries.filter((e) => e.dayStatus === "WEEKLY_OFF").length,
    holiday: empEntries.filter((e) => e.dayStatus === "PUBLIC_HOLIDAY").length,
    leave: empEntries.filter(
      (e) =>
        e.dayStatus === "PLANNED_LEAVE" ||
        e.dayStatus === "COMP_OFF" ||
        e.dayStatus === "UNAVAILABLE"
    ).length,
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <User className="h-5 w-5" />
          </div>
          <div>
            <select
              value={targetEmp.id}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="text-sm font-bold text-slate-900 outline-none"
            >
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} · {emp.name} ({emp.roleType})
                </option>
              ))}
            </select>
            <div className="text-xs text-slate-500">
              {bootstrap.pods.find((p) => p.id === targetEmp.podId)?.name} ·{" "}
              {targetEmp.defaultShift} Shift · Comp-Off Net Balance:{" "}
              <strong>{bootstrap.compOffBalances[targetEmp.id] ?? 0}</strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
            Working: {counts.working}d
          </span>
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">
            Weekly Offs: {counts.weeklyOff}d
          </span>
          <span className="rounded-lg bg-violet-50 px-3 py-1.5 font-semibold text-violet-700">
            Holidays: {counts.holiday}d
          </span>
          <span className="rounded-lg bg-amber-50 px-3 py-1.5 font-semibold text-amber-800">
            Leaves/CO: {counts.leave}d
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {empEntries.map((entry) => {
          const meta = STATUS_META[entry.dayStatus];
          return (
            <button
              key={entry.date}
              onClick={() => onSelectCell(targetEmp, entry)}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-brand-400"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1 text-xs font-bold text-slate-800">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {entry.date.slice(5)} ({shortWeekday(entry.date)})
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                >
                  {meta.short}
                </span>
              </div>
              {entry.assignments.length > 0 ? (
                <div className="space-y-1">
                  {entry.assignments.map((a, i) => (
                    <div
                      key={i}
                      className="rounded bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      {a.brandName} · {a.processCode}
                      {a.isBackup ? " (Backup)" : ""}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">{meta.label}</div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
