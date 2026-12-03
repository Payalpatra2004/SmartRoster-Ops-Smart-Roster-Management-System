import {
  computeStreakIfWorking,
  entryKey,
  isWorkingStatus,
  recommendBackupsForRuleDate,
} from "./backups";
import {
  evaluateRuleOnDate,
  getDayOfWeek,
  getMonthDates,
  isDateInRange,
  isHolidayForBrand,
} from "./calendar";
import type {
  AssignmentItem,
  CompOffCreditEvent,
  DayStatus,
  DomainSnapshot,
  EmployeeData,
  GeneratedRosterEntry,
  RosterGenerationResult,
} from "./types";
import { validateRoster } from "./validator";

export function generateMonthlyRoster(params: {
  year: number;
  month: number;
  snapshot: DomainSnapshot;
  autoAssignBackups?: boolean;
}): RosterGenerationResult {
  const { year, month, snapshot, autoAssignBackups = false } = params;
  const monthDates = getMonthDates(year, month);

  const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
  const processMap = new Map(snapshot.processes.map((p) => [p.id, p]));
  const ruleMap = new Map(snapshot.rules.map((r) => [r.id, r]));

  const primaryAllocsByEmp = new Map<string, AssignmentItem[]>();
  const primaryOwnersByRule = new Map<string, string[]>();

  for (const alloc of snapshot.allocations) {
    if (!alloc.isPrimary) continue;
    const rule = ruleMap.get(alloc.brandProcessRuleId);
    if (!rule) continue;
    const brand = brandMap.get(rule.brandId);
    const proc = processMap.get(rule.processId);
    if (!brand || !proc || !brand.isActive || !proc.isActive) continue;

    const list = primaryAllocsByEmp.get(alloc.employeeId) ?? [];
    list.push({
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
    primaryAllocsByEmp.set(alloc.employeeId, list);

    const ruleOwners = primaryOwnersByRule.get(rule.id) ?? [];
    ruleOwners.push(alloc.employeeId);
    primaryOwnersByRule.set(rule.id, ruleOwners);
  }

  const entryMap = new Map<string, GeneratedRosterEntry>();

  // Step 1: Initialize entries with hard leave locks and public holiday locks
  for (const emp of snapshot.employees) {
    if (!emp.isActive) continue;
    const baseAssignments = primaryAllocsByEmp.get(emp.id) ?? [];

    for (const dateStr of monthDates) {
      const approvedLeave = snapshot.leaves.find(
        (l) =>
          l.employeeId === emp.id &&
          l.status === "APPROVED" &&
          isDateInRange(dateStr, l.startDate, l.endDate)
      );

      if (approvedLeave) {
        const status: DayStatus =
          approvedLeave.type === "COMP_OFF"
            ? "COMP_OFF"
            : approvedLeave.type === "UNAVAILABLE"
            ? "UNAVAILABLE"
            : "PLANNED_LEAVE";
        entryMap.set(entryKey(emp.id, dateStr), {
          employeeId: emp.id,
          date: dateStr,
          dayStatus: status,
          shiftSlot: null,
          assignments: [],
          isManualOverride: false,
          notes: approvedLeave.reason ?? null,
        });
        continue;
      }

      // Filter assignments to rules actually operating today
      const activeToday: AssignmentItem[] = [];
      let anyHolidayClosed = false;
      let anyOperating = false;

      for (const item of baseAssignments) {
        const rule = ruleMap.get(item.brandProcessRuleId);
        if (!rule) continue;
        const evalDay = evaluateRuleOnDate(rule, dateStr, snapshot.holidays);
        if (evalDay.operating) {
          anyOperating = true;
          activeToday.push({ ...item });
        } else if (evalDay.isPublicHoliday) {
          anyHolidayClosed = true;
        }
      }

      // If employee has primary allocations and ALL assigned brands are closed due to Public Holiday
      const isGlobalPH = snapshot.holidays.some(
        (h) => h.date === dateStr && h.isGlobal
      );
      if (
        (baseAssignments.length > 0 && !anyOperating && anyHolidayClosed) ||
        (baseAssignments.length === 0 && isGlobalPH && emp.roleType === "SPECIALIST")
      ) {
        entryMap.set(entryKey(emp.id, dateStr), {
          employeeId: emp.id,
          date: dateStr,
          dayStatus: "PUBLIC_HOLIDAY",
          shiftSlot: null,
          assignments: [],
          isManualOverride: false,
        });
        continue;
      }

      const initialShift =
        activeToday.length > 0 ? activeToday[0].shiftSlot : null;

      entryMap.set(entryKey(emp.id, dateStr), {
        employeeId: emp.id,
        date: dateStr,
        dayStatus: "WORKING",
        shiftSlot: initialShift,
        assignments: activeToday,
        isManualOverride: false,
      });
    }
  }

  // Step 2: Cycle-based Weekly-Off Placement
  // Process specialists first, then pod leads, then floaters (so floaters stagger around gaps)
  const roleOrder: Record<EmployeeData["roleType"], number> = {
    SPECIALIST: 0,
    POD_LEAD: 1,
    FLOATER: 2,
  };
  const sortedEmployees = [...snapshot.employees]
    .filter((e) => e.isActive)
    .sort((a, b) => roleOrder[a.roleType] - roleOrder[b.roleType]);

  const sundayOffCounts = new Map<string, number>();
  const floaterOffByDay = new Map<string, number>();
  const podGapDemandByDay = new Map<string, number>(); // `${podId}::${date}`

  // Pre-count available backup pool capacity per pod (Floaters + Pod Leads)
  const podBackupPoolSize = new Map<string, number>();
  for (const emp of snapshot.employees) {
    if (!emp.isActive) continue;
    if (emp.roleType === "FLOATER" || emp.roleType === "POD_LEAD") {
      podBackupPoolSize.set(
        emp.podId,
        (podBackupPoolSize.get(emp.podId) ?? 0) + 1
      );
    }
  }

  function streakBeforeDate(empId: string, dateStr: string): number {
    const idx = monthDates.indexOf(dateStr);
    let streak = 0;
    for (let i = idx - 1; i >= 0; i--) {
      const e = entryMap.get(entryKey(empId, monthDates[i]));
      if (e && isWorkingStatus(e.dayStatus)) streak++;
      else break;
    }
    return streak;
  }

  function maxStreakInPrefixWithOff(
    empId: string,
    endIdx: number,
    offDate: string
  ): number {
    let maxS = 0;
    let cur = 0;
    for (let i = 0; i <= endIdx; i++) {
      const d = monthDates[i];
      if (d === offDate) {
        cur = 0;
        continue;
      }
      const e = entryMap.get(entryKey(empId, d));
      if (e && isWorkingStatus(e.dayStatus)) {
        cur++;
        if (cur > maxS) maxS = cur;
      } else {
        cur = 0;
      }
    }
    return maxS;
  }

  for (const emp of sortedEmployees) {
    const baseAssignments = primaryAllocsByEmp.get(emp.id) ?? [];

    // Split month into 7-day blocks + trailing block if needed
    const cycles: string[][] = [];
    for (let i = 0; i < monthDates.length; i += 7) {
      cycles.push(monthDates.slice(i, i + 7));
    }

    for (const cycleDates of cycles) {
      const isFullCycle = cycleDates.length === 7;
      const cycleEndIdx = monthDates.indexOf(cycleDates[cycleDates.length - 1]);
      const horizonIdx = cycleEndIdx;
      let existingOffs = cycleDates.filter((d) => {
        const entry = entryMap.get(entryKey(emp.id, d));
        return (
          entry &&
          entry.dayStatus !== "PUBLIC_HOLIDAY" &&
          !isWorkingStatus(entry.dayStatus)
        );
      }).length;

      const targetOffs = isFullCycle ? emp.weeklyOffsPerWeek : 0;

      // Also check if trailing partial cycle would breach maxConsecutiveDays without an off
      const needsTrailingOff =
        !isFullCycle &&
        cycleDates.some(
          (d) =>
            computeStreakIfWorking(emp.id, d, monthDates, entryMap) >
            emp.maxConsecutiveDays
        );

      let needed = Math.max(0, targetOffs - existingOffs);
      if (needsTrailingOff && existingOffs === 0) needed = 1;

      while (needed > 0) {
        let bestDate: string | null = null;
        let bestScore = -Infinity;
        let bestCausesGap = false;

        for (const candidateDate of cycleDates) {
          const entry = entryMap.get(entryKey(emp.id, candidateDate));
          if (!entry || !isWorkingStatus(entry.dayStatus)) continue;

          const dow = getDayOfWeek(candidateDate);
          let score = 0;
          let candidateCausesGap = false;

          // Fixed weekly off day check
          if (emp.fixedOffDays.includes(dow)) {
            score += 2000;
          }

          // Consecutive streak safety across cycle boundary & upcoming locked holidays
          const projectedMaxStreak = maxStreakInPrefixWithOff(
            emp.id,
            horizonIdx,
            candidateDate
          );
          if (projectedMaxStreak > emp.maxConsecutiveDays) {
            score -=
              6000 + (projectedMaxStreak - emp.maxConsecutiveDays) * 4000;
          } else {
            // Prefer spacing offs evenly near max allowed streak so subsequent cycles stay flexible
            const beforeLen = streakBeforeDate(emp.id, candidateDate);
            score += beforeLen * 15;
          }

          // Coverage impact assessment
          if (baseAssignments.length === 0) {
            // Floater or non-primary Pod Lead: stagger offs across floaters so pool isn't empty
            const floaterPenalty = (floaterOffByDay.get(candidateDate) ?? 0) * 350;
            const gapDemandOnDay =
              podGapDemandByDay.get(`${emp.podId}::${candidateDate}`) ?? 0;
            score += 400 - floaterPenalty - gapDemandOnDay * 300;
          } else {
            let allClosedToday = true;
            let causesGap = false;
            let preservesSharedCoverage = true;

            for (const item of baseAssignments) {
              const rule = ruleMap.get(item.brandProcessRuleId);
              if (!rule) continue;
              const evalDay = evaluateRuleOnDate(
                rule,
                candidateDate,
                snapshot.holidays
              );
              if (!evalDay.operating) continue;

              allClosedToday = false;
              const owners = primaryOwnersByRule.get(rule.id) ?? [];
              let remainingWorking = 0;
              for (const ownerId of owners) {
                if (ownerId === emp.id) continue;
                const ownerEntry = entryMap.get(entryKey(ownerId, candidateDate));
                if (
                  ownerEntry &&
                  isWorkingStatus(ownerEntry.dayStatus) &&
                  ownerEntry.assignments.some(
                    (a) => a.brandProcessRuleId === rule.id
                  )
                ) {
                  remainingWorking++;
                }
              }

              if (remainingWorking < evalDay.minRequired) {
                causesGap = true;
                preservesSharedCoverage = false;
              }
            }

            if (allClosedToday) {
              score += 1000;
            } else if (!causesGap && preservesSharedCoverage) {
              score += 500;
            } else {
              candidateCausesGap = true;
              const podKey = `${emp.podId}::${candidateDate}`;
              const usedBackups = podGapDemandByDay.get(podKey) ?? 0;
              const poolCap = Math.max(
                1,
                (podBackupPoolSize.get(emp.podId) ?? 1) - 1
              );
              if (autoAssignBackups && usedBackups >= poolCap) {
                // Avoid piling multiple single-owner offs onto the exact same day (e.g. Sunday stampede)
                score -= 2200;
              } else {
                score -= 600 + usedBackups * 250;
              }
            }
          }

          // Fair Sunday rotation
          if (dow === 0) {
            const mySundays = sundayOffCounts.get(emp.id) ?? 0;
            score += Math.max(0, 150 - mySundays * 75);
          }

          // Soft preference bonus
          if (emp.preferredOffDays.includes(dow)) {
            score += 80;
          }

          if (score > bestScore) {
            bestScore = score;
            bestDate = candidateDate;
            bestCausesGap = candidateCausesGap;
          }
        }

        if (!bestDate) break;

        entryMap.set(entryKey(emp.id, bestDate), {
          employeeId: emp.id,
          date: bestDate,
          dayStatus: "WEEKLY_OFF",
          shiftSlot: null,
          assignments: [],
          isManualOverride: false,
        });

        if (getDayOfWeek(bestDate) === 0) {
          sundayOffCounts.set(emp.id, (sundayOffCounts.get(emp.id) ?? 0) + 1);
        }
        if (emp.roleType === "FLOATER") {
          floaterOffByDay.set(bestDate, (floaterOffByDay.get(bestDate) ?? 0) + 1);
        }
        if (bestCausesGap) {
          const podKey = `${emp.podId}::${bestDate}`;
          podGapDemandByDay.set(podKey, (podGapDemandByDay.get(podKey) ?? 0) + 1);
        }

        needed--;
        existingOffs++;
      }
    }
  }

  // Step 3: Optional Backup Auto-Assignment for uncovered/understaffed slots
  if (autoAssignBackups) {
    for (const dateStr of monthDates) {
      for (const rule of snapshot.rules) {
        const brand = brandMap.get(rule.brandId);
        const proc = processMap.get(rule.processId);
        if (!brand || !proc || !brand.isActive || !proc.isActive) continue;

        const evalDay = evaluateRuleOnDate(rule, dateStr, snapshot.holidays);
        if (!evalDay.operating || evalDay.minRequired === 0) continue;

        let currentWorking = 0;
        for (const emp of snapshot.employees) {
          const entry = entryMap.get(entryKey(emp.id, dateStr));
          if (
            entry &&
            isWorkingStatus(entry.dayStatus) &&
            entry.assignments.some((a) => a.brandProcessRuleId === rule.id)
          ) {
            currentWorking++;
          }
        }

        while (currentWorking < evalDay.minRequired) {
          const candidates = recommendBackupsForRuleDate({
            rule,
            brand,
            process: proc,
            dateStr,
            snapshot,
            entryMap,
            monthDates,
            neededWeight: 0.5,
          });
          if (candidates.length === 0) break;

          const top = candidates[0];
          const targetEntry = entryMap.get(entryKey(top.employeeId, dateStr));
          if (!targetEntry) break;

          const backupItem: AssignmentItem = {
            brandId: brand.id,
            brandName: brand.name,
            brandCode: brand.code,
            processId: proc.id,
            processCode: proc.code,
            brandProcessRuleId: rule.id,
            shiftSlot: rule.shiftSlot,
            capacityWeight: Math.min(0.5, top.remainingCapacity),
            isBackup: true,
          };

          targetEntry.dayStatus =
            targetEntry.assignments.length === 0 ? "BACKUP_COVER" : "WORKING";
          targetEntry.shiftSlot = targetEntry.shiftSlot ?? rule.shiftSlot;
          targetEntry.assignments.push(backupItem);
          currentWorking++;
        }
      }
    }
  }

  // Step 4: Comp-Off Accrual for employees working on a Global Public Holiday
  const compOffCredits: CompOffCreditEvent[] = [];
  for (const dateStr of monthDates) {
    const globalHoliday = snapshot.holidays.find(
      (h) => h.date === dateStr && h.isGlobal
    );
    if (!globalHoliday) continue;

    for (const emp of snapshot.employees) {
      if (!emp.isActive) continue;
      const entry = entryMap.get(entryKey(emp.id, dateStr));
      if (!entry || !isWorkingStatus(entry.dayStatus)) continue;
      if (entry.assignments.length === 0) continue;

      // Credit +1 Comp-Off when working on an applicable public holiday
      const workedHolidayBrand = entry.assignments.some((a) => {
        const holInfo = isHolidayForBrand(
          a.brandId,
          dateStr,
          snapshot.holidays
        );
        return holInfo.isGlobalHoliday;
      });
      if (workedHolidayBrand) {
        compOffCredits.push({
          employeeId: emp.id,
          eventDate: dateStr,
          delta: 1,
          reason: `Worked on Public Holiday (${globalHoliday.name})`,
        });
      }
    }
  }

  const entries = Array.from(entryMap.values());
  const { conflicts, coverageMatrix } = validateRoster(
    year,
    month,
    snapshot,
    entries
  );

  return {
    year,
    month,
    entries,
    conflicts,
    coverageMatrix,
    compOffCredits,
  };
}
