import { entryKey, getEntryLoad, isWorkingStatus } from "./backups";
import { evaluateRuleOnDate, getDayOfWeek, getMonthDates, isDateInRange } from "./calendar";
import type {
  DailyRuleCoverage,
  DomainSnapshot,
  GeneratedConflict,
  GeneratedRosterEntry,
} from "./types";

export function validateRoster(
  year: number,
  month: number,
  snapshot: DomainSnapshot,
  entries: GeneratedRosterEntry[]
): {
  conflicts: GeneratedConflict[];
  coverageMatrix: DailyRuleCoverage[];
} {
  const monthDates = getMonthDates(year, month);
  const conflicts: GeneratedConflict[] = [];
  const coverageMatrix: DailyRuleCoverage[] = [];

  const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
  const processMap = new Map(snapshot.processes.map((p) => [p.id, p]));
  const empMap = new Map(snapshot.employees.map((e) => [e.id, e]));

  const entryMap = new Map<string, GeneratedRosterEntry>();
  for (const e of entries) {
    entryMap.set(entryKey(e.employeeId, e.date), e);
  }

  // Primary owners per rule for root-cause and cascade attribution
  const primaryOwnersByRule = new Map<string, string[]>();
  for (const alloc of snapshot.allocations) {
    if (!alloc.isPrimary) continue;
    const list = primaryOwnersByRule.get(alloc.brandProcessRuleId) ?? [];
    list.push(alloc.employeeId);
    primaryOwnersByRule.set(alloc.brandProcessRuleId, list);
  }

  // Track brand deficits caused per (employeeId, date) for CROSS_BRAND_CASCADE
  const employeeCausedBrandDeficits = new Map<string, Set<string>>();

  // 1. Brand-Process daily coverage checks
  for (const dateStr of monthDates) {
    for (const rule of snapshot.rules) {
      const brand = brandMap.get(rule.brandId);
      const proc = processMap.get(rule.processId);
      if (!brand || !proc || !brand.isActive || !proc.isActive) continue;

      const evalDay = evaluateRuleOnDate(rule, dateStr, snapshot.holidays);
      const workingEmployeeIds: string[] = [];
      let backupCount = 0;

      for (const emp of snapshot.employees) {
        if (!emp.isActive) continue;
        const entry = entryMap.get(entryKey(emp.id, dateStr));
        if (!entry || !isWorkingStatus(entry.dayStatus)) continue;
        const match = entry.assignments.find(
          (a) => a.brandProcessRuleId === rule.id
        );
        if (match) {
          workingEmployeeIds.push(emp.id);
          if (match.isBackup) backupCount++;
        }
      }

      const actualCount = workingEmployeeIds.length;
      let status: DailyRuleCoverage["status"] = "CLOSED";
      if (evalDay.operating) {
        if (actualCount === 0) status = "UNCOVERED";
        else if (actualCount < evalDay.minRequired) status = "UNDERSTAFFED";
        else if (backupCount > 0) status = "COVERED_BY_BACKUP";
        else status = "COVERED";
      }

      coverageMatrix.push({
        date: dateStr,
        brandProcessRuleId: rule.id,
        brandId: brand.id,
        brandName: brand.name,
        brandCode: brand.code,
        processId: proc.id,
        processCode: proc.code,
        operating: evalDay.operating,
        isPublicHoliday: evalDay.isPublicHoliday,
        minRequired: evalDay.minRequired,
        actualCount,
        backupCount,
        status,
        workingEmployeeIds,
      });

      if (!evalDay.operating) continue;

      if (actualCount < evalDay.minRequired) {
        const primaryIds = primaryOwnersByRule.get(rule.id) ?? [];
        const offReasons: string[] = [];
        let hasLeaveRootCause = false;

        for (const pId of primaryIds) {
          const pEmp = empMap.get(pId);
          const pEntry = entryMap.get(entryKey(pId, dateStr));
          if (!pEmp || !pEntry) continue;
          if (!isWorkingStatus(pEntry.dayStatus)) {
            offReasons.push(`${pEmp.name} (${pEntry.dayStatus})`);
            const cascadeKey = `${pId}::${dateStr}`;
            const bSet =
              employeeCausedBrandDeficits.get(cascadeKey) ?? new Set<string>();
            bSet.add(brand.id);
            employeeCausedBrandDeficits.set(cascadeKey, bSet);

            if (
              pEntry.dayStatus === "PLANNED_LEAVE" ||
              pEntry.dayStatus === "COMP_OFF" ||
              pEntry.dayStatus === "UNAVAILABLE"
            ) {
              hasLeaveRootCause = true;
            }
          }
        }

        const isUncovered = actualCount === 0;
        conflicts.push({
          date: dateStr,
          severity: "ERROR",
          code: isUncovered ? "UNCOVERED_REQUIRED_DAY" : "UNDERSTAFFED_PROCESS",
          brandId: brand.id,
          processId: proc.id,
          employeeId: primaryIds.length === 1 ? primaryIds[0] : null,
          message: isUncovered
            ? `${brand.name} — ${proc.code} has ZERO coverage on ${dateStr} (requires ${evalDay.minRequired}).`
            : `${brand.name} — ${proc.code} is understaffed on ${dateStr} (${actualCount}/${evalDay.minRequired}).`,
          rootCause:
            offReasons.length > 0
              ? `Assigned primary staff unavailable: ${offReasons.join(", ")}.`
              : `Insufficient primary staff allocated (${primaryIds.length} assigned vs ${evalDay.minRequired} required).`,
          suggestedAction:
            "Assign an eligible Floater/Pod Lead backup or adjust weekly off / staffing allocation.",
          resolved: false,
        });

        if (hasLeaveRootCause) {
          const absentLeaveOwners = primaryIds.filter((pId) => {
            const st = entryMap.get(entryKey(pId, dateStr))?.dayStatus;
            return (
              st === "PLANNED_LEAVE" ||
              st === "COMP_OFF" ||
              st === "UNAVAILABLE"
            );
          });
          for (const pId of absentLeaveOwners) {
            const pEmp = empMap.get(pId);
            conflicts.push({
              date: dateStr,
              severity: "ERROR",
              code: "LEAVE_COVERAGE_CONFLICT",
              brandId: brand.id,
              processId: proc.id,
              employeeId: pId,
              message: `${pEmp?.name ?? "Employee"}'s leave/unavailability leaves ${brand.name} (${proc.code}) short on ${dateStr}.`,
              rootCause: `Approved leave/unavailability conflicts with ${brand.name}'s required operating day.`,
              suggestedAction:
                "Assign a backup cover from the same pod or Floater pool.",
              resolved: false,
            });
          }
        }
      }
    }
  }

  // 2. Cross-brand cascade conflicts
  for (const [key, impactedBrands] of employeeCausedBrandDeficits.entries()) {
    if (impactedBrands.size >= 2) {
      const [empId, dateStr] = key.split("::");
      const emp = empMap.get(empId);
      const brandNames = Array.from(impactedBrands)
        .map((id) => brandMap.get(id)?.name ?? id)
        .join(", ");
      conflicts.push({
        date: dateStr,
        severity: "ERROR",
        code: "CROSS_BRAND_CASCADE",
        employeeId: empId,
        brandId: null,
        processId: null,
        message: `${emp?.name ?? "Employee"}'s absence on ${dateStr} creates cascading gaps across ${impactedBrands.size} brands (${brandNames}).`,
        rootCause:
          "Cross-brand resource is off/unavailable while multiple client brands require coverage.",
        suggestedAction:
          "Assign separate backups per affected brand or stagger this employee's off day.",
        resolved: false,
      });
    }
  }

  // 3. Employee-level hard & soft checks
  const podSundayCounts = new Map<string, Array<{ empId: string; name: string; sundays: number }>>();

  for (const emp of snapshot.employees) {
    if (!emp.isActive) continue;

    let streak = 0;
    let sundayOffs = 0;

    for (let idx = 0; idx < monthDates.length; idx++) {
      const dateStr = monthDates[idx];
      const entry = entryMap.get(entryKey(emp.id, dateStr));
      if (!entry) continue;

      const working = isWorkingStatus(entry.dayStatus);
      const dow = getDayOfWeek(dateStr);

      if (working) {
        streak++;
        if (streak === emp.maxConsecutiveDays + 1) {
          conflicts.push({
            date: dateStr,
            severity: "ERROR",
            code: "CONSECUTIVE_DAYS_EXCEEDED",
            employeeId: emp.id,
            message: `${emp.name} is scheduled ${streak} consecutive working days ending ${dateStr} (max ${emp.maxConsecutiveDays}).`,
            rootCause: "No weekly off, leave, or holiday rest day within consecutive limit.",
            suggestedAction: "Insert a weekly off or swap rest days.",
            resolved: false,
          });
        }

        // Shift incompatibility
        const distinctShifts = new Set(entry.assignments.map((a) => a.shiftSlot));
        if (distinctShifts.size > 1) {
          conflicts.push({
            date: dateStr,
            severity: "ERROR",
            code: "INCOMPATIBLE_SHIFT",
            employeeId: emp.id,
            message: `${emp.name} is assigned incompatible shifts (${Array.from(distinctShifts).join(" + ")}) on ${dateStr}.`,
            rootCause: "Multiple brand/process allocations have conflicting shift windows.",
            suggestedAction: "Align shift slots or reassign one process to another shift peer.",
            resolved: false,
          });
        }

        // Capacity overload
        const load = getEntryLoad(entry);
        if (load > emp.dailyCapacity + 1e-6) {
          conflicts.push({
            date: dateStr,
            severity: "ERROR",
            code: "CAPACITY_EXCEEDED",
            employeeId: emp.id,
            message: `${emp.name}'s daily workload on ${dateStr} is ${Math.round(load * 100)}% (max ${Math.round(emp.dailyCapacity * 100)}%).`,
            rootCause: "Combined cross-brand or backup assignments exceed daily FTE capacity.",
            suggestedAction: "Remove an overlapping assignment or reassign backup cover.",
            resolved: false,
          });
        }

        // Soft constraint: preferred off day overridden
        if (emp.preferredOffDays.includes(dow)) {
          conflicts.push({
            date: dateStr,
            severity: "WARNING",
            code: "PREFERENCE_OVERRIDDEN",
            employeeId: emp.id,
            message: `${emp.name} scheduled to work on preferred off day (${dateStr}).`,
            rootCause: "Mandatory client coverage or operational constraints took priority over soft preference.",
            suggestedAction: "Optional: swap weekly off if backup coverage is arranged.",
            resolved: false,
          });
        }
      } else {
        streak = 0;
        if (dow === 0) sundayOffs++;
      }

      // Approved leave mismatch check (e.g. manual edit forced working on approved leave)
      const hasApprovedLeave = snapshot.leaves.some(
        (l) =>
          l.employeeId === emp.id &&
          l.status === "APPROVED" &&
          isDateInRange(dateStr, l.startDate, l.endDate)
      );
      if (hasApprovedLeave && working) {
        conflicts.push({
          date: dateStr,
          severity: "ERROR",
          code: "LEAVE_COVERAGE_CONFLICT",
          employeeId: emp.id,
          message: `${emp.name} is marked ${entry.dayStatus} on ${dateStr} despite an APPROVED leave/unavailability.`,
          rootCause: "Manual schedule override conflicts with approved leave record.",
          suggestedAction: "Restore leave status and assign an eligible backup instead.",
          resolved: false,
        });
      }
    }

    // 7-day cycle weekly-off check (full 7-day blocks)
    for (let start = 0; start + 7 <= monthDates.length; start += 7) {
      let offCount = 0;
      for (let d = start; d < start + 7; d++) {
        const e = entryMap.get(entryKey(emp.id, monthDates[d]));
        if (e && !isWorkingStatus(e.dayStatus)) {
          offCount++;
        }
      }
      if (offCount < emp.weeklyOffsPerWeek) {
        conflicts.push({
          date: monthDates[start + 6],
          severity: "ERROR",
          code: "MISSING_WEEKLY_OFF",
          employeeId: emp.id,
          message: `${emp.name} has only ${offCount} off day(s) in cycle ${monthDates[start]} to ${monthDates[start + 6]} (requires ${emp.weeklyOffsPerWeek}).`,
          rootCause: "Insufficient weekly offs scheduled in 7-day cycle.",
          suggestedAction: "Assign a weekly off day within this cycle.",
          resolved: false,
        });
      }
    }

    // Track Sunday off fairness per pod for specialists/floaters
    if (emp.roleType !== "POD_LEAD" && emp.fixedOffDays.length === 0) {
      const list = podSundayCounts.get(emp.podId) ?? [];
      list.push({ empId: emp.id, name: emp.name, sundays: sundayOffs });
      podSundayCounts.set(emp.podId, list);
    }
  }

  // 4. Soft check: Fair Sunday distribution within each pod
  const podMap = new Map(snapshot.pods.map((p) => [p.id, p]));
  for (const [podId, stats] of podSundayCounts.entries()) {
    if (stats.length < 2) continue;
    const minSun = Math.min(...stats.map((s) => s.sundays));
    const maxSun = Math.max(...stats.map((s) => s.sundays));
    if (maxSun - minSun > 1) {
      const lowStaff = stats
        .filter((s) => s.sundays === minSun)
        .map((s) => `${s.name} (${s.sundays})`)
        .slice(0, 3)
        .join(", ");
      const podName = podMap.get(podId)?.name ?? "Pod";
      conflicts.push({
        date: monthDates[monthDates.length - 1],
        severity: "WARNING",
        code: "UNFAIR_SUNDAY_DISTRIBUTION",
        message: `${podName} Sunday off distribution varies from ${minSun} to ${maxSun} days (${lowStaff} at lowest).`,
        rootCause: "Some employees cover 365-day brands while peers cover Mon-Sat brands.",
        suggestedAction: "Optional: rotate floaters on Sundays to give 365-day owners occasional Sunday relief.",
        resolved: false,
      });
    }
  }

  return { conflicts, coverageMatrix };
}
