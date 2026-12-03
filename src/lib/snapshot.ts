import { prisma } from "./prisma";
import type {
  AssignmentItem,
  DomainSnapshot,
  GeneratedConflict,
  GeneratedRosterEntry,
  LeaveStatus,
  LeaveType,
  OperatingMode,
  RoleType,
  ShiftSlot,
} from "./engine/types";

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadDomainSnapshot(): Promise<DomainSnapshot> {
  const [pods, employees, brands, processes, rules, allocations, holidays, leaves] =
    await Promise.all([
      prisma.pod.findMany({ orderBy: { name: "asc" } }),
      prisma.employee.findMany({ orderBy: { employeeCode: "asc" } }),
      prisma.brand.findMany({ orderBy: { code: "asc" } }),
      prisma.process.findMany({ orderBy: { code: "asc" } }),
      prisma.brandProcessRule.findMany(),
      prisma.resourceAllocation.findMany(),
      prisma.publicHoliday.findMany({
        include: { brandOverrides: true },
        orderBy: { date: "asc" },
      }),
      prisma.leaveRequest.findMany({ orderBy: { startDate: "asc" } }),
    ]);

  return {
    pods: pods.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      leadEmployeeId: p.leadEmployeeId,
    })),
    employees: employees.map((e) => ({
      id: e.id,
      employeeCode: e.employeeCode,
      name: e.name,
      email: e.email,
      roleType: e.roleType as RoleType,
      podId: e.podId,
      defaultShift: e.defaultShift as ShiftSlot,
      weeklyOffsPerWeek: e.weeklyOffsPerWeek,
      maxConsecutiveDays: e.maxConsecutiveDays,
      dailyCapacity: e.dailyCapacity,
      preferredOffDays: parseJson<number[]>(e.preferredOffDays, []),
      fixedOffDays: parseJson<number[]>(e.fixedOffDays, []),
      isActive: e.isActive,
    })),
    brands: brands.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      podId: b.podId,
      isActive: b.isActive,
    })),
    processes: processes.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      isActive: p.isActive,
    })),
    rules: rules.map((r) => ({
      id: r.id,
      brandId: r.brandId,
      processId: r.processId,
      operatingMode: r.operatingMode as OperatingMode,
      operatingDays: parseJson<number[]>(r.operatingDays, [1, 2, 3, 4, 5, 6]),
      observesPublicHolidays: r.observesPublicHolidays,
      minStaffingDefault: r.minStaffingDefault,
      dayOfWeekMinStaffing: parseJson<Record<string, number>>(
        r.dayOfWeekMinStaffing,
        {}
      ),
      dateMinStaffingOverrides: parseJson<Record<string, number>>(
        r.dateMinStaffingOverrides,
        {}
      ),
      shiftSlot: r.shiftSlot as ShiftSlot,
    })),
    allocations: allocations.map((a) => ({
      id: a.id,
      employeeId: a.employeeId,
      brandProcessRuleId: a.brandProcessRuleId,
      shiftSlot: a.shiftSlot as ShiftSlot,
      capacityWeight: a.capacityWeight,
      isPrimary: a.isPrimary,
    })),
    holidays: holidays.map((h) => ({
      id: h.id,
      date: h.date,
      name: h.name,
      isGlobal: h.isGlobal,
      brandOverrides: h.brandOverrides.map((o) => ({
        brandId: o.brandId,
        appliesToBrand: o.appliesToBrand,
      })),
    })),
    leaves: leaves.map((l) => ({
      id: l.id,
      employeeId: l.employeeId,
      startDate: l.startDate,
      endDate: l.endDate,
      type: l.type as LeaveType,
      status: l.status as LeaveStatus,
      reason: l.reason,
    })),
  };
}

export async function loadRosterEntriesFromDb(
  rosterId: string
): Promise<GeneratedRosterEntry[]> {
  const rows = await prisma.rosterEntry.findMany({
    where: { rosterId },
  });
  return rows.map((row) => ({
    employeeId: row.employeeId,
    date: row.date,
    dayStatus: row.dayStatus as GeneratedRosterEntry["dayStatus"],
    shiftSlot: row.shiftSlot as ShiftSlot | null,
    assignments: parseJson<AssignmentItem[]>(row.assignmentsJson, []),
    isManualOverride: row.isManualOverride,
    notes: row.notes,
  }));
}

export async function persistRosterValidation(
  rosterId: string,
  entries: GeneratedRosterEntry[],
  conflicts: GeneratedConflict[]
) {
  await prisma.$transaction([
    prisma.rosterEntry.deleteMany({ where: { rosterId } }),
    ...(entries.length > 0
      ? [
          prisma.rosterEntry.createMany({
            data: entries.map((entry) => ({
              rosterId,
              employeeId: entry.employeeId,
              date: entry.date,
              dayStatus: entry.dayStatus,
              shiftSlot: entry.shiftSlot,
              assignmentsJson: JSON.stringify(entry.assignments),
              isManualOverride: entry.isManualOverride,
              notes: entry.notes ?? null,
            })),
          }),
        ]
      : []),
    prisma.rosterConflict.deleteMany({ where: { rosterId } }),
    ...(conflicts.length > 0
      ? [
          prisma.rosterConflict.createMany({
            data: conflicts.map((c) => ({
              rosterId,
              date: c.date,
              severity: c.severity,
              code: c.code,
              brandId: c.brandId ?? null,
              processId: c.processId ?? null,
              employeeId: c.employeeId ?? null,
              message: c.message,
              rootCause: c.rootCause,
              suggestedAction: c.suggestedAction,
              resolved: c.resolved,
            })),
          }),
        ]
      : []),
  ]);
}
