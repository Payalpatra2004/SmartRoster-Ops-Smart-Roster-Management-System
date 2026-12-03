import { z } from "zod";

export const shiftSlotSchema = z.enum(["MORNING", "GENERAL", "EVENING"]);
export const roleTypeSchema = z.enum(["SPECIALIST", "POD_LEAD", "FLOATER"]);
export const operatingModeSchema = z.enum([
  "365_DAYS",
  "DAILY_EXCEPT_PH",
  "MON_SAT_EXCEPT_PH",
  "CUSTOM_DAYS",
]);

export const podInputSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2),
  description: z.string().optional().nullable(),
  leadEmployeeId: z.string().optional().nullable(),
});

export const employeeInputSchema = z.object({
  id: z.string().optional(),
  employeeCode: z.string().min(2),
  name: z.string().min(2),
  email: z.string().email(),
  roleType: roleTypeSchema.default("SPECIALIST"),
  podId: z.string().min(1),
  defaultShift: shiftSlotSchema.default("GENERAL"),
  weeklyOffsPerWeek: z.number().int().min(0).max(3).default(1),
  maxConsecutiveDays: z.number().int().min(1).max(14).default(6),
  dailyCapacity: z.number().min(0.25).max(2.0).default(1.0),
  preferredOffDays: z.array(z.number().int().min(0).max(6)).default([]),
  fixedOffDays: z.array(z.number().int().min(0).max(6)).default([]),
  isActive: z.boolean().default(true),
});

export const brandInputSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(2).max(10),
  name: z.string().min(2),
  podId: z.string().min(1),
  isActive: z.boolean().default(true),
});

export const processInputSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(2).max(20),
  name: z.string().min(2),
  description: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const ruleInputSchema = z.object({
  id: z.string().optional(),
  brandId: z.string().min(1),
  processId: z.string().min(1),
  operatingMode: operatingModeSchema.default("MON_SAT_EXCEPT_PH"),
  operatingDays: z.array(z.number().int().min(0).max(6)).default([1, 2, 3, 4, 5, 6]),
  observesPublicHolidays: z.boolean().default(true),
  minStaffingDefault: z.number().int().min(1).max(20).default(1),
  dayOfWeekMinStaffing: z.record(z.string(), z.number().int().min(0)).default({}),
  dateMinStaffingOverrides: z.record(z.string(), z.number().int().min(0)).default({}),
  shiftSlot: shiftSlotSchema.default("GENERAL"),
});

export const allocationInputSchema = z.object({
  id: z.string().optional(),
  employeeId: z.string().min(1),
  brandProcessRuleId: z.string().min(1),
  shiftSlot: shiftSlotSchema.default("GENERAL"),
  capacityWeight: z.number().min(0.1).max(1.5).default(0.5),
  isPrimary: z.boolean().default(true),
});

export const holidayInputSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  name: z.string().min(2),
  isGlobal: z.boolean().default(true),
  brandOverrides: z
    .array(
      z.object({
        brandId: z.string().min(1),
        appliesToBrand: z.boolean(),
      })
    )
    .default([]),
});

export const leaveInputSchema = z.object({
  id: z.string().optional(),
  employeeId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["PLANNED_LEAVE", "UNAVAILABLE", "COMP_OFF"]).default("PLANNED_LEAVE"),
  status: z.enum(["APPROVED", "PENDING", "CANCELLED"]).default("APPROVED"),
  reason: z.string().optional().nullable(),
});
