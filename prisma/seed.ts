import { PrismaClient } from "@prisma/client";
import { generateMonthlyRoster } from "../src/lib/engine";
import {
  buildRealisticSeedData,
  DEFAULT_SEED_MONTH,
  DEFAULT_SEED_YEAR,
} from "./seed-data";

const prisma = new PrismaClient();

export async function seedDatabase() {
  const data = buildRealisticSeedData();

  // Compute roster before opening DB transaction so transaction time stays minimal
  const generated = generateMonthlyRoster({
    year: DEFAULT_SEED_YEAR,
    month: DEFAULT_SEED_MONTH,
    snapshot: data,
    autoAssignBackups: true,
  });

  await prisma.$transaction([
    prisma.rosterConflict.deleteMany(),
    prisma.rosterEntry.deleteMany(),
    prisma.compOffLedger.deleteMany(),
    prisma.roster.deleteMany(),
    prisma.leaveRequest.deleteMany(),
    prisma.brandHolidayOverride.deleteMany(),
    prisma.publicHoliday.deleteMany(),
    prisma.resourceAllocation.deleteMany(),
    prisma.brandProcessRule.deleteMany(),
    prisma.brand.deleteMany(),
    prisma.process.deleteMany(),
    prisma.employee.deleteMany(),
    prisma.pod.deleteMany(),
  ]);

  await prisma.pod.createMany({
    data: data.pods.map((pod) => ({
      id: pod.id,
      name: pod.name,
      description: pod.description ?? null,
      leadEmployeeId: null,
    })),
  });

  await prisma.employee.createMany({
    data: data.employees.map((emp) => ({
      id: emp.id,
      employeeCode: emp.employeeCode,
      name: emp.name,
      email: emp.email,
      roleType: emp.roleType,
      podId: emp.podId,
      defaultShift: emp.defaultShift,
      weeklyOffsPerWeek: emp.weeklyOffsPerWeek,
      maxConsecutiveDays: emp.maxConsecutiveDays,
      dailyCapacity: emp.dailyCapacity,
      preferredOffDays: JSON.stringify(emp.preferredOffDays),
      fixedOffDays: JSON.stringify(emp.fixedOffDays),
      isActive: emp.isActive,
    })),
  });

  for (const pod of data.pods) {
    if (pod.leadEmployeeId) {
      await prisma.pod.update({
        where: { id: pod.id },
        data: { leadEmployeeId: pod.leadEmployeeId },
      });
    }
  }

  await prisma.process.createMany({ data: data.processes });
  await prisma.brand.createMany({ data: data.brands });

  await prisma.brandProcessRule.createMany({
    data: data.rules.map((rule) => ({
      id: rule.id,
      brandId: rule.brandId,
      processId: rule.processId,
      operatingMode: rule.operatingMode,
      operatingDays: JSON.stringify(rule.operatingDays),
      observesPublicHolidays: rule.observesPublicHolidays,
      minStaffingDefault: rule.minStaffingDefault,
      dayOfWeekMinStaffing: JSON.stringify(rule.dayOfWeekMinStaffing),
      dateMinStaffingOverrides: JSON.stringify(
        rule.dateMinStaffingOverrides
      ),
      shiftSlot: rule.shiftSlot,
    })),
  });

  await prisma.resourceAllocation.createMany({ data: data.allocations });

  await prisma.publicHoliday.createMany({
    data: data.holidays.map((holiday) => ({
      id: holiday.id,
      date: holiday.date,
      name: holiday.name,
      isGlobal: holiday.isGlobal,
    })),
  });

  const holidayOverrides = data.holidays.flatMap((holiday) =>
    holiday.brandOverrides.map((ov) => ({
      brandId: ov.brandId,
      publicHolidayId: holiday.id,
      appliesToBrand: ov.appliesToBrand,
    }))
  );
  if (holidayOverrides.length > 0) {
    await prisma.brandHolidayOverride.createMany({ data: holidayOverrides });
  }

  await prisma.leaveRequest.createMany({
    data: data.leaves.map((leave) => ({
      id: leave.id,
      employeeId: leave.employeeId,
      startDate: leave.startDate,
      endDate: leave.endDate,
      type: leave.type,
      status: leave.status,
      reason: leave.reason ?? null,
    })),
  });

  const roster = await prisma.roster.upsert({
    where: {
      year_month: {
        year: DEFAULT_SEED_YEAR,
        month: DEFAULT_SEED_MONTH,
      },
    },
    update: {
      status: "DRAFT",
      autoAssignBackups: true,
      generatedAt: new Date(),
      publishedAt: null,
    },
    create: {
      year: DEFAULT_SEED_YEAR,
      month: DEFAULT_SEED_MONTH,
      status: "DRAFT",
      autoAssignBackups: true,
    },
  });

  await prisma.$transaction([
    prisma.rosterEntry.deleteMany({ where: { rosterId: roster.id } }),
    prisma.rosterEntry.createMany({
      data: generated.entries.map((entry) => ({
        rosterId: roster.id,
        employeeId: entry.employeeId,
        date: entry.date,
        dayStatus: entry.dayStatus,
        shiftSlot: entry.shiftSlot,
        assignmentsJson: JSON.stringify(entry.assignments),
        isManualOverride: entry.isManualOverride,
        notes: entry.notes ?? null,
      })),
    }),
    prisma.rosterConflict.deleteMany({ where: { rosterId: roster.id } }),
    ...(generated.conflicts.length > 0
      ? [
          prisma.rosterConflict.createMany({
            data: generated.conflicts.map((conflict) => ({
              rosterId: roster.id,
              date: conflict.date,
              severity: conflict.severity,
              code: conflict.code,
              brandId: conflict.brandId ?? null,
              processId: conflict.processId ?? null,
              employeeId: conflict.employeeId ?? null,
              message: conflict.message,
              rootCause: conflict.rootCause,
              suggestedAction: conflict.suggestedAction,
              resolved: conflict.resolved,
            })),
          }),
        ]
      : []),
    prisma.compOffLedger.deleteMany({ where: { rosterId: roster.id } }),
    prisma.compOffLedger.createMany({
      data: [
        ...generated.compOffCredits.map((credit) => ({
          employeeId: credit.employeeId,
          rosterId: roster.id,
          eventDate: credit.eventDate,
          delta: credit.delta,
          reason: credit.reason,
        })),
        {
          employeeId: "emp-008",
          rosterId: roster.id,
          eventDate: "2026-12-18",
          delta: -1,
          reason: "Redeemed approved Comp-Off",
        },
      ],
    }),
  ]);

  console.log(
    `Seeded ${data.pods.length} pods, ${data.employees.length} employees, ${data.brands.length} brands, ${data.rules.length} rules, ${generated.entries.length} roster entries, and ${generated.conflicts.length} detected conflicts.`
  );
}

if (require.main === module) {
  seedDatabase()
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
