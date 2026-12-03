import {
  entryKey,
  getEntryLoad,
  isWorkingStatus,
  recommendBackupsForRuleDate,
} from "./backups";
import { evaluateRuleOnDate, getMonthDates, isDateInRange } from "./calendar";
import type {
  AssignmentItem,
  BackupCandidate,
  DailyRuleCoverage,
  DayStatus,
  DomainSnapshot,
  GeneratedConflict,
  GeneratedRosterEntry,
  LeaveType,
  OperatingMode,
  ShiftSlot,
} from "./types";
import { validateRoster } from "./validator";

function cloneEntries(entries: GeneratedRosterEntry[]): GeneratedRosterEntry[] {
  return entries.map((e) => ({
    ...e,
    assignments: e.assignments.map((a) => ({ ...a })),
  }));
}

function conflictSignature(c: GeneratedConflict): string {
  return `${c.date}::${c.code}::${c.brandId ?? ""}::${c.processId ?? ""}::${c.employeeId ?? ""}`;
}

function diffConflicts(
  before: GeneratedConflict[],
  after: GeneratedConflict[]
): {
  newlyIntroduced: GeneratedConflict[];
  resolved: GeneratedConflict[];
} {
  const beforeMap = new Map(before.map((c) => [conflictSignature(c), c]));
  const afterMap = new Map(after.map((c) => [conflictSignature(c), c]));

  const newlyIntroduced = after.filter(
    (c) => !beforeMap.has(conflictSignature(c))
  );
  const resolved = before.filter(
    (c) => !afterMap.has(conflictSignature(c))
  );
  return { newlyIntroduced, resolved };
}

export type EditAction =
  | {
      type: "UPDATE_STATUS";
      employeeId: string;
      date: string;
      dayStatus: DayStatus;
      shiftSlot?: ShiftSlot | null;
      assignments?: AssignmentItem[];
      notes?: string | null;
    }
  | {
      type: "SWAP_WEEKLY_OFF";
      employeeAId: string;
      dateA: string;
      employeeBId: string;
      dateB: string;
    }
  | {
      type: "ASSIGN_BACKUP";
      backupEmployeeId: string;
      brandProcessRuleId: string;
      date: string;
      capacityWeight?: number;
    }
  | {
      type: "REMOVE_BACKUP";
      backupEmployeeId: string;
      brandProcessRuleId: string;
      date: string;
    };

export interface EditPreviewResult {
  beforeConflicts: GeneratedConflict[];
  afterConflicts: GeneratedConflict[];
  newlyIntroduced: GeneratedConflict[];
  resolved: GeneratedConflict[];
  afterEntries: GeneratedRosterEntry[];
  afterCoverage: DailyRuleCoverage[];
}

export function previewEntryEdit(params: {
  year: number;
  month: number;
  snapshot: DomainSnapshot;
  currentEntries: GeneratedRosterEntry[];
  action: EditAction;
}): EditPreviewResult {
  const { year, month, snapshot, currentEntries, action } = params;
  const before = validateRoster(year, month, snapshot, currentEntries);
  const nextEntries = cloneEntries(currentEntries);
  const entryMap = new Map(
    nextEntries.map((e) => [entryKey(e.employeeId, e.date), e])
  );

  const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
  const processMap = new Map(snapshot.processes.map((p) => [p.id, p]));
  const ruleMap = new Map(snapshot.rules.map((r) => [r.id, r]));
  const empMap = new Map(snapshot.employees.map((e) => [e.id, e]));

  if (action.type === "UPDATE_STATUS") {
    const target = entryMap.get(entryKey(action.employeeId, action.date));
    if (target) {
      target.dayStatus = action.dayStatus;
      target.isManualOverride = true;
      target.notes = action.notes ?? target.notes;

      if (!isWorkingStatus(action.dayStatus)) {
        target.shiftSlot = null;
        target.assignments = [];
      } else if (action.assignments) {
        target.assignments = action.assignments;
        target.shiftSlot =
          action.shiftSlot ??
          action.assignments[0]?.shiftSlot ??
          empMap.get(action.employeeId)?.defaultShift ??
          "GENERAL";
      } else if (target.assignments.length === 0) {
        // Restore primary operating rules for this employee on that date
        const restored: AssignmentItem[] = [];
        for (const alloc of snapshot.allocations) {
          if (!alloc.isPrimary || alloc.employeeId !== action.employeeId) continue;
          const rule = ruleMap.get(alloc.brandProcessRuleId);
          if (!rule) continue;
          const evalDay = evaluateRuleOnDate(rule, action.date, snapshot.holidays);
          if (!evalDay.operating) continue;
          const brand = brandMap.get(rule.brandId);
          const proc = processMap.get(rule.processId);
          if (!brand || !proc) continue;
          restored.push({
            brandId: brand.id,
            brandName: brand.name,
            brandCode: brand.code,
            processId: proc.id,
            processCode: proc.code,
            brandProcessRuleId: rule.id,
            shiftSlot: alloc.shiftSlot,
            capacityWeight: alloc.capacityWeight,
            isBackup: false,
          });
        }
        target.assignments = restored;
        target.shiftSlot =
          action.shiftSlot ??
          restored[0]?.shiftSlot ??
          empMap.get(action.employeeId)?.defaultShift ??
          "GENERAL";
      }
    }
  } else if (action.type === "SWAP_WEEKLY_OFF") {
    const entryA = entryMap.get(entryKey(action.employeeAId, action.dateA));
    const entryB = entryMap.get(entryKey(action.employeeBId, action.dateB));
    if (entryA && entryB) {
      const statusA = entryA.dayStatus;
      const shiftA = entryA.shiftSlot;
      const assignA = entryA.assignments;

      entryA.dayStatus = entryB.dayStatus;
      entryA.shiftSlot = entryB.shiftSlot;
      entryA.assignments = entryB.assignments;
      entryA.isManualOverride = true;

      entryB.dayStatus = statusA;
      entryB.shiftSlot = shiftA;
      entryB.assignments = assignA;
      entryB.isManualOverride = true;
    }
  } else if (action.type === "ASSIGN_BACKUP") {
    const target = entryMap.get(
      entryKey(action.backupEmployeeId, action.date)
    );
    const rule = ruleMap.get(action.brandProcessRuleId);
    const emp = empMap.get(action.backupEmployeeId);
    if (target && rule && emp) {
      const brand = brandMap.get(rule.brandId);
      const proc = processMap.get(rule.processId);
      if (brand && proc) {
        const remaining = Math.max(
          0.25,
          Number((emp.dailyCapacity - getEntryLoad(target)).toFixed(2))
        );
        const weight = action.capacityWeight ?? Math.min(0.5, remaining);
        target.dayStatus =
          target.assignments.length === 0 ? "BACKUP_COVER" : "WORKING";
        target.shiftSlot = target.shiftSlot ?? rule.shiftSlot;
        target.isManualOverride = true;
        if (
          !target.assignments.some(
            (a) => a.brandProcessRuleId === rule.id
          )
        ) {
          target.assignments.push({
            brandId: brand.id,
            brandName: brand.name,
            brandCode: brand.code,
            processId: proc.id,
            processCode: proc.code,
            brandProcessRuleId: rule.id,
            shiftSlot: rule.shiftSlot,
            capacityWeight: weight,
            isBackup: true,
          });
        }
      }
    }
  } else if (action.type === "REMOVE_BACKUP") {
    const target = entryMap.get(
      entryKey(action.backupEmployeeId, action.date)
    );
    if (target) {
      target.assignments = target.assignments.filter(
        (a) =>
          !(a.brandProcessRuleId === action.brandProcessRuleId && a.isBackup)
      );
      target.isManualOverride = true;
      if (target.assignments.length === 0) {
        target.dayStatus = "WORKING";
        target.shiftSlot = null;
      } else {
        target.dayStatus = "WORKING";
        target.shiftSlot = target.assignments[0].shiftSlot;
      }
    }
  }

  const after = validateRoster(year, month, snapshot, nextEntries);
  const delta = diffConflicts(before.conflicts, after.conflicts);

  return {
    beforeConflicts: before.conflicts,
    afterConflicts: after.conflicts,
    newlyIntroduced: delta.newlyIntroduced,
    resolved: delta.resolved,
    afterEntries: nextEntries,
    afterCoverage: after.coverageMatrix,
  };
}

export type MidMonthChangeRequest =
  | {
      type: "EMPLOYEE_UNAVAILABLE";
      employeeId: string;
      startDate: string;
      endDate: string;
      leaveType: LeaveType;
      reason?: string;
      autoAssignBackups?: boolean;
    }
  | {
      type: "BRAND_RULE_UPDATED";
      ruleId: string;
      operatingMode?: OperatingMode;
      operatingDays?: number[];
      minStaffingDefault?: number;
      dateMinStaffingOverrides?: Record<string, number>;
      autoAssignBackups?: boolean;
    };

export interface GapRecommendation {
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

export interface MidMonthChangeResult {
  beforeConflicts: GeneratedConflict[];
  afterConflicts: GeneratedConflict[];
  newlyIntroduced: GeneratedConflict[];
  resolved: GeneratedConflict[];
  updatedSnapshot: DomainSnapshot;
  updatedEntries: GeneratedRosterEntry[];
  updatedCoverage: DailyRuleCoverage[];
  gapRecommendations: GapRecommendation[];
  preservedMultiResourceProcesses: Array<{
    date: string;
    brandName: string;
    processCode: string;
    actualCount: number;
    minRequired: number;
  }>;
  autoAssignedCount: number;
}

export function applyMidMonthChange(params: {
  year: number;
  month: number;
  snapshot: DomainSnapshot;
  currentEntries: GeneratedRosterEntry[];
  change: MidMonthChangeRequest;
}): MidMonthChangeResult {
  const { year, month, snapshot, currentEntries, change } = params;
  const monthDates = getMonthDates(year, month);
  const before = validateRoster(year, month, snapshot, currentEntries);

  const nextSnapshot: DomainSnapshot = {
    ...snapshot,
    rules: snapshot.rules.map((r) => ({
      ...r,
      operatingDays: [...r.operatingDays],
      dayOfWeekMinStaffing: { ...r.dayOfWeekMinStaffing },
      dateMinStaffingOverrides: { ...r.dateMinStaffingOverrides },
    })),
    leaves: [...snapshot.leaves],
  };

  const nextEntries = cloneEntries(currentEntries);
  const entryMap = new Map(
    nextEntries.map((e) => [entryKey(e.employeeId, e.date), e])
  );

  const brandMap = new Map(nextSnapshot.brands.map((b) => [b.id, b]));
  const processMap = new Map(nextSnapshot.processes.map((p) => [p.id, p]));
  const ruleMap = new Map(nextSnapshot.rules.map((r) => [r.id, r]));

  const impactedRuleDates = new Set<string>();
  const impactedDates = new Set<string>();

  if (change.type === "EMPLOYEE_UNAVAILABLE") {
    nextSnapshot.leaves.push({
      id: `sim-leave-${Date.now()}`,
      employeeId: change.employeeId,
      startDate: change.startDate,
      endDate: change.endDate,
      type: change.leaveType,
      status: "APPROVED",
      reason: change.reason ?? "Mid-month unavailability update",
    });

    const newStatus: DayStatus =
      change.leaveType === "COMP_OFF"
        ? "COMP_OFF"
        : change.leaveType === "UNAVAILABLE"
        ? "UNAVAILABLE"
        : "PLANNED_LEAVE";

    for (const dateStr of monthDates) {
      if (!isDateInRange(dateStr, change.startDate, change.endDate)) continue;
      const entry = entryMap.get(entryKey(change.employeeId, dateStr));
      if (!entry) continue;

      for (const a of entry.assignments) {
        impactedRuleDates.add(`${a.brandProcessRuleId}::${dateStr}`);
      }
      // Also flag primary rules assigned to this employee even if they were on weekly off before
      for (const alloc of nextSnapshot.allocations) {
        if (alloc.isPrimary && alloc.employeeId === change.employeeId) {
          impactedRuleDates.add(`${alloc.brandProcessRuleId}::${dateStr}`);
        }
      }
      impactedDates.add(dateStr);

      entry.dayStatus = newStatus;
      entry.shiftSlot = null;
      entry.assignments = [];
      entry.isManualOverride = true;
      entry.notes = change.reason ?? "Mid-month change";
    }
  } else if (change.type === "BRAND_RULE_UPDATED") {
    const rule = ruleMap.get(change.ruleId);
    if (rule) {
      if (change.operatingMode) rule.operatingMode = change.operatingMode;
      if (change.operatingDays) rule.operatingDays = [...change.operatingDays];
      if (change.minStaffingDefault !== undefined) {
        rule.minStaffingDefault = change.minStaffingDefault;
      }
      if (change.dateMinStaffingOverrides) {
        rule.dateMinStaffingOverrides = {
          ...rule.dateMinStaffingOverrides,
          ...change.dateMinStaffingOverrides,
        };
      }

      const brand = brandMap.get(rule.brandId);
      const proc = processMap.get(rule.processId);

      // Update active operating assignments ONLY for primary owners of this rule
      for (const dateStr of monthDates) {
        impactedRuleDates.add(`${rule.id}::${dateStr}`);
        impactedDates.add(dateStr);

        const evalDay = evaluateRuleOnDate(rule, dateStr, nextSnapshot.holidays);
        for (const alloc of nextSnapshot.allocations) {
          if (!alloc.isPrimary || alloc.brandProcessRuleId !== rule.id) continue;
          const entry = entryMap.get(entryKey(alloc.employeeId, dateStr));
          if (!entry || !isWorkingStatus(entry.dayStatus)) continue;

          const hasRule = entry.assignments.some(
            (a) => a.brandProcessRuleId === rule.id
          );
          if (evalDay.operating && !hasRule && brand && proc) {
            entry.assignments.push({
              brandId: brand.id,
              brandName: brand.name,
              brandCode: brand.code,
              processId: proc.id,
              processCode: proc.code,
              brandProcessRuleId: rule.id,
              shiftSlot: alloc.shiftSlot,
              capacityWeight: alloc.capacityWeight,
              isBackup: false,
            });
          } else if (!evalDay.operating && hasRule) {
            entry.assignments = entry.assignments.filter(
              (a) => a.brandProcessRuleId !== rule.id
            );
          }
        }
      }
    }
  }

  // Optional targeted auto-heal using ranked backups ONLY on impacted gaps
  let autoAssignedCount = 0;
  if (change.autoAssignBackups) {
    for (const key of impactedRuleDates) {
      const [ruleId, dateStr] = key.split("::");
      const rule = ruleMap.get(ruleId);
      if (!rule) continue;
      const brand = brandMap.get(rule.brandId);
      const proc = processMap.get(rule.processId);
      if (!brand || !proc) continue;

      const evalDay = evaluateRuleOnDate(rule, dateStr, nextSnapshot.holidays);
      if (!evalDay.operating) continue;

      let workingCount = 0;
      for (const emp of nextSnapshot.employees) {
        const entry = entryMap.get(entryKey(emp.id, dateStr));
        if (
          entry &&
          isWorkingStatus(entry.dayStatus) &&
          entry.assignments.some((a) => a.brandProcessRuleId === rule.id)
        ) {
          workingCount++;
        }
      }

      while (workingCount < evalDay.minRequired) {
        const candidates = recommendBackupsForRuleDate({
          rule,
          brand,
          process: proc,
          dateStr,
          snapshot: nextSnapshot,
          entryMap,
          monthDates,
          neededWeight: 0.5,
        });
        if (candidates.length === 0) break;
        const top = candidates[0];
        const target = entryMap.get(entryKey(top.employeeId, dateStr));
        if (!target) break;

        target.dayStatus =
          target.assignments.length === 0 ? "BACKUP_COVER" : "WORKING";
        target.shiftSlot = target.shiftSlot ?? rule.shiftSlot;
        target.isManualOverride = true;
        target.assignments.push({
          brandId: brand.id,
          brandName: brand.name,
          brandCode: brand.code,
          processId: proc.id,
          processCode: proc.code,
          brandProcessRuleId: rule.id,
          shiftSlot: rule.shiftSlot,
          capacityWeight: Math.min(0.5, top.remainingCapacity),
          isBackup: true,
        });
        workingCount++;
        autoAssignedCount++;
      }
    }
  }

  const after = validateRoster(year, month, nextSnapshot, nextEntries);
  const delta = diffConflicts(before.conflicts, after.conflicts);

  // Build ranked backup recommendations for any remaining impacted gaps
  const gapRecommendations: GapRecommendation[] = [];
  const preservedMultiResourceProcesses: MidMonthChangeResult["preservedMultiResourceProcesses"] = [];

  for (const cov of after.coverageMatrix) {
    if (!impactedRuleDates.has(`${cov.brandProcessRuleId}::${cov.date}`)) {
      continue;
    }
    if (cov.status === "UNCOVERED" || cov.status === "UNDERSTAFFED") {
      const rule = ruleMap.get(cov.brandProcessRuleId);
      const brand = brandMap.get(cov.brandId);
      const proc = processMap.get(cov.processId);
      if (rule && brand && proc) {
        const recommendedBackups = recommendBackupsForRuleDate({
          rule,
          brand,
          process: proc,
          dateStr: cov.date,
          snapshot: nextSnapshot,
          entryMap,
          monthDates,
          neededWeight: 0.5,
        }).slice(0, 3);

        gapRecommendations.push({
          date: cov.date,
          brandId: cov.brandId,
          brandName: cov.brandName,
          processId: cov.processId,
          processCode: cov.processCode,
          brandProcessRuleId: cov.brandProcessRuleId,
          status: cov.status,
          minRequired: cov.minRequired,
          actualCount: cov.actualCount,
          recommendedBackups,
        });
      }
    } else if (
      cov.operating &&
      (cov.status === "COVERED" || cov.status === "COVERED_BY_BACKUP")
    ) {
      preservedMultiResourceProcesses.push({
        date: cov.date,
        brandName: cov.brandName,
        processCode: cov.processCode,
        actualCount: cov.actualCount,
        minRequired: cov.minRequired,
      });
    }
  }

  return {
    beforeConflicts: before.conflicts,
    afterConflicts: after.conflicts,
    newlyIntroduced: delta.newlyIntroduced,
    resolved: delta.resolved,
    updatedSnapshot: nextSnapshot,
    updatedEntries: nextEntries,
    updatedCoverage: after.coverageMatrix,
    gapRecommendations,
    preservedMultiResourceProcesses,
    autoAssignedCount,
  };
}
