import type {
  BackupCandidate,
  BrandData,
  BrandProcessRuleData,
  DayStatus,
  DomainSnapshot,
  GeneratedRosterEntry,
  ProcessData,
} from "./types";

export function isWorkingStatus(status: DayStatus): boolean {
  return status === "WORKING" || status === "BACKUP_COVER";
}

export function getEntryLoad(entry: GeneratedRosterEntry): number {
  if (!isWorkingStatus(entry.dayStatus)) return 0;
  return entry.assignments.reduce((sum, a) => sum + a.capacityWeight, 0);
}

export function entryKey(employeeId: string, date: string): string {
  return `${employeeId}::${date}`;
}

export function computeStreakIfWorking(
  employeeId: string,
  targetDate: string,
  monthDates: string[],
  entryMap: Map<string, GeneratedRosterEntry>
): number {
  const idx = monthDates.indexOf(targetDate);
  if (idx === -1) return 1;

  let streak = 1;
  for (let i = idx - 1; i >= 0; i--) {
    const e = entryMap.get(entryKey(employeeId, monthDates[i]));
    if (e && isWorkingStatus(e.dayStatus)) {
      streak++;
    } else {
      break;
    }
  }
  for (let i = idx + 1; i < monthDates.length; i++) {
    const e = entryMap.get(entryKey(employeeId, monthDates[i]));
    if (e && isWorkingStatus(e.dayStatus)) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function recommendBackupsForRuleDate(params: {
  rule: BrandProcessRuleData;
  brand: BrandData;
  process: ProcessData;
  dateStr: string;
  snapshot: DomainSnapshot;
  entryMap: Map<string, GeneratedRosterEntry>;
  monthDates: string[];
  neededWeight?: number;
}): BackupCandidate[] {
  const {
    rule,
    brand,
    dateStr,
    snapshot,
    entryMap,
    monthDates,
    neededWeight = 0.5,
  } = params;

  const secondaryRuleSet = new Set(
    snapshot.allocations
      .filter((a) => !a.isPrimary && a.brandProcessRuleId === rule.id)
      .map((a) => a.employeeId)
  );
  const brandRuleIds = new Set(
    snapshot.rules.filter((r) => r.brandId === brand.id).map((r) => r.id)
  );
  const brandFamiliarSet = new Set(
    snapshot.allocations
      .filter((a) => brandRuleIds.has(a.brandProcessRuleId))
      .map((a) => a.employeeId)
  );

  // Count how many backup shifts each employee already has this month for fairness
  const monthlyBackupCounts = new Map<string, number>();
  for (const entry of entryMap.values()) {
    if (entry.assignments.some((a) => a.isBackup)) {
      monthlyBackupCounts.set(
        entry.employeeId,
        (monthlyBackupCounts.get(entry.employeeId) ?? 0) + 1
      );
    }
  }

  const candidates: BackupCandidate[] = [];

  for (const emp of snapshot.employees) {
    if (!emp.isActive) continue;

    const entry = entryMap.get(entryKey(emp.id, dateStr));
    if (!entry) continue;

    // Must not be on leave, comp-off, unavailable, or weekly off
    if (
      entry.dayStatus === "PLANNED_LEAVE" ||
      entry.dayStatus === "COMP_OFF" ||
      entry.dayStatus === "UNAVAILABLE" ||
      entry.dayStatus === "WEEKLY_OFF" ||
      entry.dayStatus === "PUBLIC_HOLIDAY"
    ) {
      continue;
    }

    // Must not already cover this exact rule on this date
    if (entry.assignments.some((a) => a.brandProcessRuleId === rule.id)) {
      continue;
    }

    // Shift compatibility: idle floaters/leads (no assignments yet) can adapt; otherwise must match active shift
    const activeShift = entry.assignments[0]?.shiftSlot ?? null;
    if (activeShift !== null && activeShift !== rule.shiftSlot) {
      continue;
    }

    const currentLoad = getEntryLoad(entry);
    const remainingCapacity = Number(
      (emp.dailyCapacity - currentLoad).toFixed(2)
    );
    if (remainingCapacity + 1e-6 < neededWeight) {
      continue;
    }

    const projectedStreak = computeStreakIfWorking(
      emp.id,
      dateStr,
      monthDates,
      entryMap
    );
    if (projectedStreak > emp.maxConsecutiveDays) {
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    if (emp.roleType === "FLOATER") {
      score += 40;
      reasons.push("Dedicated Floater pool");
    }
    if (emp.podId === brand.podId) {
      score += 30;
      reasons.push("Same operational pod");
    }
    if (secondaryRuleSet.has(emp.id)) {
      score += 25;
      reasons.push("Pre-trained secondary backup");
    } else if (brandFamiliarSet.has(emp.id)) {
      score += 18;
      reasons.push("Familiar with brand");
    }
    if (emp.roleType === "POD_LEAD") {
      score += 20;
      reasons.push("Pod Lead oversight cover");
    }
    if (emp.defaultShift === rule.shiftSlot) {
      score += 25;
      reasons.push(`Native ${rule.shiftSlot} shift match`);
    }

    const existingBackups = monthlyBackupCounts.get(emp.id) ?? 0;
    const fairnessBonus = Math.max(0, 15 - existingBackups * 3);
    score += fairnessBonus;
    if (existingBackups === 0) {
      reasons.push("Zero backup load so far");
    }

    score += Math.round(remainingCapacity * 10);
    reasons.push(`${Math.round(remainingCapacity * 100)}% free capacity`);

    candidates.push({
      employeeId: emp.id,
      employeeName: emp.name,
      employeeCode: emp.employeeCode,
      roleType: emp.roleType,
      podId: emp.podId,
      score,
      reasons,
      currentLoad: Number(currentLoad.toFixed(2)),
      remainingCapacity,
      shiftSlot: entry.assignments.length > 0 ? entry.shiftSlot : rule.shiftSlot,
    });
  }

  return candidates.sort((a, b) => b.score - a.score);
}
