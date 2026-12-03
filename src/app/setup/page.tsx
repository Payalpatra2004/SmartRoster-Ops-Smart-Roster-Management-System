"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  LeaveType,
  OperatingMode,
  RoleType,
  ShiftSlot,
} from "@/lib/engine/types";
import { useApp } from "@/components/AppContext";

type SetupTab = "employees" | "pods" | "brands" | "allocations" | "holidays";

export default function MasterSetupPage() {
  const { bootstrap, refreshAll, showToast } = useApp();
  const [tab, setTab] = useState<SetupTab>("employees");

  // Pod & Process form
  const [podName, setPodName] = useState("");
  const [podDesc, setPodDesc] = useState("");
  const [podLeadId, setPodLeadId] = useState("");
  const [procCode, setProcCode] = useState("");
  const [procName, setProcName] = useState("");
  const [procDesc, setProcDesc] = useState("");

  // Employee form
  const [empCode, setEmpCode] = useState("");
  const [empName, setEmpName] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPodId, setEmpPodId] = useState("pod-alpha");
  const [empRole, setEmpRole] = useState<RoleType>("SPECIALIST");
  const [empShift, setEmpShift] = useState<ShiftSlot>("GENERAL");
  const [empWeeklyOffs, setEmpWeeklyOffs] = useState(1);

  // Brand + Rule form
  const [brandCode, setBrandCode] = useState("");
  const [brandName, setBrandName] = useState("");
  const [brandPodId, setBrandPodId] = useState("pod-alpha");
  const [ruleBrandId, setRuleBrandId] = useState("br-01");
  const [ruleProcessId, setRuleProcessId] = useState("proc-cs");
  const [ruleMode, setRuleMode] = useState<OperatingMode>("MON_SAT_EXCEPT_PH");
  const [ruleMinStaff, setRuleMinStaff] = useState(1);
  const [ruleShift, setRuleShift] = useState<ShiftSlot>("GENERAL");

  // Allocation form
  const [allocEmpId, setAllocEmpId] = useState("emp-003");
  const [allocRuleId, setAllocRuleId] = useState("rule-01-cs");
  const [allocShift, setAllocShift] = useState<ShiftSlot>("GENERAL");
  const [allocWeight, setAllocWeight] = useState(0.5);
  const [allocPrimary, setAllocPrimary] = useState(true);

  // Holiday & Leave form
  const [holDate, setHolDate] = useState("2026-12-26");
  const [holName, setHolName] = useState("");
  const [lvEmpId, setLvEmpId] = useState("emp-004");
  const [lvStart, setLvStart] = useState("2026-12-19");
  const [lvEnd, setLvEnd] = useState("2026-12-19");
  const [lvType, setLvType] = useState<LeaveType>("PLANNED_LEAVE");
  const [lvReason, setLvReason] = useState("");

  if (!bootstrap) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Loading Master Data...
      </div>
    );
  }

  const canMutate = true;

  const apiCall = async (
    url: string,
    method: string,
    body?: unknown,
    successMsg?: string
  ) => {
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Request failed");
      }
      await refreshAll();
      if (successMsg) showToast("success", successMsg);
    } catch (err) {
      showToast("error", err instanceof Error ? err.message : "Operation failed");
    }
  };

  const podMap = new Map(bootstrap.pods.map((p) => [p.id, p.name]));
  const empMap = new Map(bootstrap.employees.map((e) => [e.id, e]));
  const brandMap = new Map(bootstrap.brands.map((b) => [b.id, b]));
  const procMap = new Map(bootstrap.processes.map((p) => [p.id, p]));
  const ruleMap = new Map(bootstrap.rules.map((r) => [r.id, r]));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-base font-bold text-slate-900">
            Master Data, Rules & Allocations
          </h1>
          <p className="text-xs text-slate-500">
            Configure employees, pods, D2C brands, process operating calendars,
            holidays, leaves, and resource assignments without code changes.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          {(
            [
              { id: "employees", label: `Employees (${bootstrap.employees.length})` },
              { id: "pods", label: `Pods & Processes (${bootstrap.pods.length})` },
              { id: "brands", label: `Brands & Rules (${bootstrap.brands.length})` },
              { id: "allocations", label: `Allocations (${bootstrap.allocations.length})` },
              { id: "holidays", label: `Holidays & Leaves` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3 py-1.5 ${
                tab === t.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!canMutate && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Read-only view: switch to <strong>Ops Manager</strong> in the top bar
          to add or remove master data records.
        </div>
      )}

      {/* EMPLOYEES TAB */}
      {tab === "employees" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {canMutate && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Add Employee
              </h2>
              <div className="space-y-2.5 text-xs">
                <input
                  placeholder="Code (e.g. EMP031)"
                  value={empCode}
                  onChange={(e) => setEmpCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Full Name"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Email"
                  value={empEmail}
                  onChange={(e) => setEmpEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={empPodId}
                    onChange={(e) => setEmpPodId(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {bootstrap.pods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={empRole}
                    onChange={(e) => setEmpRole(e.target.value as RoleType)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    <option value="SPECIALIST">Specialist</option>
                    <option value="FLOATER">Floater</option>
                    <option value="POD_LEAD">Pod Lead</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={empShift}
                    onChange={(e) => setEmpShift(e.target.value as ShiftSlot)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    <option value="MORNING">Morning</option>
                    <option value="GENERAL">General</option>
                    <option value="EVENING">Evening</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={3}
                    value={empWeeklyOffs}
                    onChange={(e) => setEmpWeeklyOffs(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                    title="Weekly offs per 7-day cycle"
                  />
                </div>
                <button
                  onClick={() =>
                    apiCall(
                      "/api/employees",
                      "POST",
                      {
                        employeeCode: empCode,
                        name: empName,
                        email: empEmail,
                        podId: empPodId,
                        roleType: empRole,
                        defaultShift: empShift,
                        weeklyOffsPerWeek: empWeeklyOffs,
                      },
                      "Employee added."
                    ).then(() => {
                      setEmpCode("");
                      setEmpName("");
                      setEmpEmail("");
                    })
                  }
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 py-2 font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Create Employee
                </button>
              </div>
            </div>
          )}

          <div
            className={`overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm ${
              canMutate ? "lg:col-span-8" : "lg:col-span-12"
            }`}
          >
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Code</th>
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Pod</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Shift</th>
                  <th className="px-3 py-2.5">Primary Load</th>
                  <th className="px-3 py-2.5">CO Bal</th>
                  {canMutate && <th className="px-3 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bootstrap.employees.map((emp) => {
                  const primaryLoad = bootstrap.allocations
                    .filter((a) => a.employeeId === emp.id && a.isPrimary)
                    .reduce((s, a) => s + a.capacityWeight, 0);
                  const overloaded = primaryLoad > emp.dailyCapacity + 1e-6;
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono">{emp.employeeCode}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {emp.name}
                      </td>
                      <td className="px-3 py-2">{podMap.get(emp.podId)}</td>
                      <td className="px-3 py-2">{emp.roleType}</td>
                      <td className="px-3 py-2">{emp.defaultShift}</td>
                      <td
                        className={`px-3 py-2 font-semibold ${
                          overloaded ? "text-rose-700" : "text-slate-700"
                        }`}
                      >
                        {Math.round(primaryLoad * 100)}%
                      </td>
                      <td className="px-3 py-2">
                        {bootstrap.compOffBalances[emp.id] ?? 0}
                      </td>
                      {canMutate && (
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() =>
                              apiCall(
                                `/api/employees?id=${emp.id}`,
                                "DELETE",
                                undefined,
                                "Employee removed."
                              )
                            }
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PODS & PROCESSES TAB */}
      {tab === "pods" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Operational Pods & Leads
            </h2>
            {canMutate && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  placeholder="Pod Name (e.g. Pod Delta)"
                  value={podName}
                  onChange={(e) => setPodName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <select
                  value={podLeadId}
                  onChange={(e) => setPodLeadId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="">Assign Pod Lead (optional)</option>
                  {bootstrap.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Description"
                  value={podDesc}
                  onChange={(e) => setPodDesc(e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  onClick={() =>
                    apiCall(
                      "/api/pods",
                      "POST",
                      {
                        name: podName,
                        description: podDesc || null,
                        leadEmployeeId: podLeadId || null,
                      },
                      "Pod created."
                    ).then(() => {
                      setPodName("");
                      setPodDesc("");
                    })
                  }
                  className="col-span-2 rounded-lg bg-brand-600 py-1.5 font-semibold text-white"
                >
                  Create Pod
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 text-xs">
              {bootstrap.pods.map((pod) => (
                <div key={pod.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900">{pod.name}</div>
                    <div className="text-[11px] text-slate-500">
                      Lead: {pod.leadEmployeeId ? empMap.get(pod.leadEmployeeId)?.name : "Unassigned"} ·{" "}
                      {pod.description ?? ""}
                    </div>
                  </div>
                  {canMutate && (
                    <button
                      onClick={() =>
                        apiCall(`/api/pods?id=${pod.id}`, "DELETE", undefined, "Pod removed.")
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Operational Processes
            </h2>
            {canMutate && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  placeholder="Code (e.g. ESCALATIONS)"
                  value={procCode}
                  onChange={(e) => setProcCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Process Name"
                  value={procName}
                  onChange={(e) => setProcName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Description"
                  value={procDesc}
                  onChange={(e) => setProcDesc(e.target.value)}
                  className="col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  onClick={() =>
                    apiCall(
                      "/api/processes",
                      "POST",
                      {
                        code: procCode,
                        name: procName,
                        description: procDesc || null,
                      },
                      "Process created."
                    ).then(() => {
                      setProcCode("");
                      setProcName("");
                      setProcDesc("");
                    })
                  }
                  className="col-span-2 rounded-lg bg-brand-600 py-1.5 font-semibold text-white"
                >
                  Create Process
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 text-xs">
              {bootstrap.processes.map((proc) => (
                <div key={proc.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono font-bold text-slate-800">{proc.code}</span> ·{" "}
                    <span className="font-semibold text-slate-900">{proc.name}</span>
                  </div>
                  {canMutate && (
                    <button
                      onClick={() =>
                        apiCall(`/api/processes?id=${proc.id}`, "DELETE", undefined, "Process removed.")
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BRANDS & RULES TAB */}
      {tab === "brands" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {canMutate && (
            <div className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-slate-900">
                  Add D2C Brand
                </h2>
                <div className="space-y-2.5 text-xs">
                  <input
                    placeholder="Brand Code (e.g. NOVA)"
                    value={brandCode}
                    onChange={(e) => setBrandCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <input
                    placeholder="Brand Name"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                  <select
                    value={brandPodId}
                    onChange={(e) => setBrandPodId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {bootstrap.pods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() =>
                      apiCall(
                        "/api/brands",
                        "POST",
                        { code: brandCode, name: brandName, podId: brandPodId },
                        "Brand added."
                      ).then(() => {
                        setBrandCode("");
                        setBrandName("");
                      })
                    }
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-brand-600 py-2 font-semibold text-white hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add Brand
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-bold text-slate-900">
                  Add Brand-Process Rule
                </h2>
                <div className="space-y-2.5 text-xs">
                  <select
                    value={ruleBrandId}
                    onChange={(e) => setRuleBrandId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {bootstrap.brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ruleProcessId}
                    onChange={(e) => setRuleProcessId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    {bootstrap.processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ruleMode}
                    onChange={(e) =>
                      setRuleMode(e.target.value as OperatingMode)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  >
                    <option value="365_DAYS">365_DAYS</option>
                    <option value="DAILY_EXCEPT_PH">DAILY_EXCEPT_PH</option>
                    <option value="MON_SAT_EXCEPT_PH">MON_SAT_EXCEPT_PH</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={ruleMinStaff}
                      onChange={(e) => setRuleMinStaff(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 px-2.5 py-2"
                      title="Minimum staffing"
                    />
                    <select
                      value={ruleShift}
                      onChange={(e) =>
                        setRuleShift(e.target.value as ShiftSlot)
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-2"
                    >
                      <option value="MORNING">MORNING</option>
                      <option value="GENERAL">GENERAL</option>
                      <option value="EVENING">EVENING</option>
                    </select>
                  </div>
                  <button
                    onClick={() =>
                      apiCall(
                        "/api/rules",
                        "POST",
                        {
                          brandId: ruleBrandId,
                          processId: ruleProcessId,
                          operatingMode: ruleMode,
                          observesPublicHolidays: ruleMode !== "365_DAYS",
                          minStaffingDefault: ruleMinStaff,
                          shiftSlot: ruleShift,
                        },
                        "Process operating rule created."
                      )
                    }
                    className="flex w-full items-center justify-center gap-1 rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    Add Rule
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            className={`overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm ${
              canMutate ? "lg:col-span-8" : "lg:col-span-12"
            }`}
          >
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Brand</th>
                  <th className="px-3 py-2.5">Process</th>
                  <th className="px-3 py-2.5">Operating Calendar</th>
                  <th className="px-3 py-2.5">Shift</th>
                  <th className="px-3 py-2.5">Min Staff</th>
                  {canMutate && <th className="px-3 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bootstrap.rules.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {brandMap.get(r.brandId)?.name}
                    </td>
                    <td className="px-3 py-2">
                      {procMap.get(r.processId)?.code}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">
                      {r.operatingMode}
                    </td>
                    <td className="px-3 py-2">{r.shiftSlot}</td>
                    <td className="px-3 py-2">{r.minStaffingDefault}</td>
                    {canMutate && (
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() =>
                            apiCall(
                              `/api/rules?id=${r.id}`,
                              "DELETE",
                              undefined,
                              "Rule removed."
                            )
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ALLOCATIONS TAB */}
      {tab === "allocations" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {canMutate && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Assign Resource Allocation
              </h2>
              <div className="space-y-2.5 text-xs">
                <select
                  value={allocEmpId}
                  onChange={(e) => setAllocEmpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {bootstrap.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.employeeCode} · {e.name}
                    </option>
                  ))}
                </select>
                <select
                  value={allocRuleId}
                  onChange={(e) => setAllocRuleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {bootstrap.rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {brandMap.get(r.brandId)?.name} —{" "}
                      {procMap.get(r.processId)?.code}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={allocShift}
                    onChange={(e) => setAllocShift(e.target.value as ShiftSlot)}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    <option value="MORNING">MORNING</option>
                    <option value="GENERAL">GENERAL</option>
                    <option value="EVENING">EVENING</option>
                  </select>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    max={1.0}
                    value={allocWeight}
                    onChange={(e) => setAllocWeight(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={allocPrimary}
                    onChange={(e) => setAllocPrimary(e.target.checked)}
                  />
                  Primary Assigned Owner (unchecked = secondary backup)
                </label>
                <button
                  onClick={() =>
                    apiCall(
                      "/api/allocations",
                      "POST",
                      {
                        employeeId: allocEmpId,
                        brandProcessRuleId: allocRuleId,
                        shiftSlot: allocShift,
                        capacityWeight: allocWeight,
                        isPrimary: allocPrimary,
                      },
                      "Allocation saved."
                    )
                  }
                  className="flex w-full items-center justify-center gap-1 rounded-lg bg-brand-600 py-2 font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Save Allocation
                </button>
              </div>
            </div>
          )}

          <div
            className={`overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm ${
              canMutate ? "lg:col-span-8" : "lg:col-span-12"
            }`}
          >
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Employee</th>
                  <th className="px-3 py-2.5">Brand · Process</th>
                  <th className="px-3 py-2.5">Shift</th>
                  <th className="px-3 py-2.5">Capacity</th>
                  <th className="px-3 py-2.5">Type</th>
                  {canMutate && <th className="px-3 py-2.5" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bootstrap.allocations.map((a) => {
                  const r = ruleMap.get(a.brandProcessRuleId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {empMap.get(a.employeeId)?.name}
                      </td>
                      <td className="px-3 py-2">
                        {r ? brandMap.get(r.brandId)?.name : ""} ·{" "}
                        {r ? procMap.get(r.processId)?.code : ""}
                      </td>
                      <td className="px-3 py-2">{a.shiftSlot}</td>
                      <td className="px-3 py-2">
                        {Math.round(a.capacityWeight * 100)}%
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            a.isPrimary
                              ? "bg-brand-100 text-brand-800"
                              : "bg-teal-100 text-teal-800"
                          }`}
                        >
                          {a.isPrimary ? "PRIMARY" : "BACKUP"}
                        </span>
                      </td>
                      {canMutate && (
                        <td className="px-3 py-2 text-right">
                          <button
                            onClick={() =>
                              apiCall(
                                `/api/allocations?id=${a.id}`,
                                "DELETE",
                                undefined,
                                "Allocation removed."
                              )
                            }
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* HOLIDAYS & LEAVES TAB */}
      {tab === "holidays" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Public Holidays
            </h2>
            {canMutate && (
              <div className="flex flex-wrap gap-2 text-xs">
                <input
                  type="date"
                  value={holDate}
                  onChange={(e) => setHolDate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Holiday Name"
                  value={holName}
                  onChange={(e) => setHolName(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  onClick={() =>
                    apiCall(
                      "/api/holidays",
                      "POST",
                      { date: holDate, name: holName, isGlobal: true },
                      "Public holiday added."
                    ).then(() => setHolName(""))
                  }
                  className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white"
                >
                  Add
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-100 text-xs">
              {bootstrap.holidays.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <span className="font-mono font-semibold">{h.date}</span> ·{" "}
                    <span className="font-semibold text-slate-900">
                      {h.name}
                    </span>
                    {h.brandOverrides.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        Overrides:{" "}
                        {h.brandOverrides
                          .map(
                            (o) =>
                              `${brandMap.get(o.brandId)?.name}: ${
                                o.appliesToBrand ? "Closed" : "Open"
                              }`
                          )
                          .join(", ")}
                      </div>
                    )}
                  </div>
                  {canMutate && (
                    <button
                      onClick={() =>
                        apiCall(
                          `/api/holidays?id=${h.id}`,
                          "DELETE",
                          undefined,
                          "Holiday removed."
                        )
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              Planned Leaves & Comp-Offs
            </h2>
            {canMutate && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={lvEmpId}
                  onChange={(e) => setLvEmpId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  {bootstrap.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <select
                  value={lvType}
                  onChange={(e) => setLvType(e.target.value as LeaveType)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                >
                  <option value="PLANNED_LEAVE">PLANNED_LEAVE</option>
                  <option value="COMP_OFF">COMP_OFF</option>
                  <option value="UNAVAILABLE">UNAVAILABLE</option>
                </select>
                <input
                  type="date"
                  value={lvStart}
                  onChange={(e) => setLvStart(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="date"
                  value={lvEnd}
                  onChange={(e) => setLvEnd(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  placeholder="Reason"
                  value={lvReason}
                  onChange={(e) => setLvReason(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <button
                  onClick={() =>
                    apiCall(
                      "/api/leaves",
                      "POST",
                      {
                        employeeId: lvEmpId,
                        startDate: lvStart,
                        endDate: lvEnd,
                        type: lvType,
                        status: "APPROVED",
                        reason: lvReason,
                      },
                      "Leave request saved."
                    ).then(() => setLvReason(""))
                  }
                  className="rounded-lg bg-brand-600 px-3 py-1.5 font-semibold text-white"
                >
                  Add Approved Leave
                </button>
              </div>
            )}

            <div className="divide-y divide-slate-100 text-xs">
              {bootstrap.leaves.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {empMap.get(l.employeeId)?.name}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono">
                      {l.startDate} → {l.endDate}
                    </span>{" "}
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      {l.type}
                    </span>
                    {l.reason && (
                      <div className="text-[11px] text-slate-500">
                        {l.reason}
                      </div>
                    )}
                  </div>
                  {canMutate && (
                    <button
                      onClick={() =>
                        apiCall(
                          `/api/leaves?id=${l.id}`,
                          "DELETE",
                          undefined,
                          "Leave removed."
                        )
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
