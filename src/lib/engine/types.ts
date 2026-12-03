export type RoleType = "SPECIALIST" | "POD_LEAD" | "FLOATER";
export type ShiftSlot = "MORNING" | "GENERAL" | "EVENING";
export type OperatingMode =
  | "365_DAYS"
  | "DAILY_EXCEPT_PH"
  | "MON_SAT_EXCEPT_PH"
  | "CUSTOM_DAYS";

export type LeaveType = "PLANNED_LEAVE" | "UNAVAILABLE" | "COMP_OFF";
export type LeaveStatus = "APPROVED" | "PENDING" | "CANCELLED";

export type DayStatus =
  | "WORKING"
  | "WEEKLY_OFF"
  | "PUBLIC_HOLIDAY"
  | "PLANNED_LEAVE"
  | "COMP_OFF"
  | "UNAVAILABLE"
  | "BACKUP_COVER";

export type ConflictSeverity = "ERROR" | "WARNING";

export type ConflictCode =
  | "UNCOVERED_REQUIRED_DAY"
  | "UNDERSTAFFED_PROCESS"
  | "INCOMPATIBLE_SHIFT"
  | "CAPACITY_EXCEEDED"
  | "LEAVE_COVERAGE_CONFLICT"
  | "CONSECUTIVE_DAYS_EXCEEDED"
  | "MISSING_WEEKLY_OFF"
  | "CROSS_BRAND_CASCADE"
  | "PREFERENCE_OVERRIDDEN"
  | "UNFAIR_SUNDAY_DISTRIBUTION";

export interface PodData {
  id: string;
  name: string;
  description?: string | null;
  leadEmployeeId?: string | null;
}

export interface EmployeeData {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  roleType: RoleType;
  podId: string;
  defaultShift: ShiftSlot;
  weeklyOffsPerWeek: number;
  maxConsecutiveDays: number;
  dailyCapacity: number;
  preferredOffDays: number[];
  fixedOffDays: number[];
  isActive: boolean;
}

export interface BrandData {
  id: string;
  code: string;
  name: string;
  podId: string;
  isActive: boolean;
}

export interface ProcessData {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface BrandProcessRuleData {
  id: string;
  brandId: string;
  processId: string;
  operatingMode: OperatingMode;
  operatingDays: number[];
  observesPublicHolidays: boolean;
  minStaffingDefault: number;
  dayOfWeekMinStaffing: Record<string, number>;
  dateMinStaffingOverrides: Record<string, number>;
  shiftSlot: ShiftSlot;
}

export interface ResourceAllocationData {
  id: string;
  employeeId: string;
  brandProcessRuleId: string;
  shiftSlot: ShiftSlot;
  capacityWeight: number;
  isPrimary: boolean;
}

export interface PublicHolidayData {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  isGlobal: boolean;
  brandOverrides: Array<{
    brandId: string;
    appliesToBrand: boolean;
  }>;
}

export interface LeaveRequestData {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  type: LeaveType;
  status: LeaveStatus;
  reason?: string | null;
}

export interface DomainSnapshot {
  pods: PodData[];
  employees: EmployeeData[];
  brands: BrandData[];
  processes: ProcessData[];
  rules: BrandProcessRuleData[];
  allocations: ResourceAllocationData[];
  holidays: PublicHolidayData[];
  leaves: LeaveRequestData[];
}

export interface AssignmentItem {
  brandId: string;
  brandName: string;
  brandCode: string;
  processId: string;
  processCode: string;
  brandProcessRuleId: string;
  shiftSlot: ShiftSlot;
  capacityWeight: number;
  isBackup: boolean;
}

export interface GeneratedRosterEntry {
  employeeId: string;
  date: string;
  dayStatus: DayStatus;
  shiftSlot: ShiftSlot | null;
  assignments: AssignmentItem[];
  isManualOverride: boolean;
  notes?: string | null;
}

export interface GeneratedConflict {
  date: string;
  severity: ConflictSeverity;
  code: ConflictCode;
  brandId?: string | null;
  processId?: string | null;
  employeeId?: string | null;
  message: string;
  rootCause: string;
  suggestedAction: string;
  resolved: boolean;
}

export interface BackupCandidate {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  roleType: RoleType;
  podId: string;
  score: number;
  reasons: string[];
  currentLoad: number;
  remainingCapacity: number;
  shiftSlot: ShiftSlot | null;
}

export interface DailyRuleCoverage {
  date: string;
  brandProcessRuleId: string;
  brandId: string;
  brandName: string;
  brandCode: string;
  processId: string;
  processCode: string;
  operating: boolean;
  isPublicHoliday: boolean;
  minRequired: number;
  actualCount: number;
  backupCount: number;
  status: "COVERED" | "COVERED_BY_BACKUP" | "UNDERSTAFFED" | "UNCOVERED" | "CLOSED";
  workingEmployeeIds: string[];
}

export interface CompOffCreditEvent {
  employeeId: string;
  eventDate: string;
  delta: number;
  reason: string;
}

export interface RosterGenerationResult {
  year: number;
  month: number;
  entries: GeneratedRosterEntry[];
  conflicts: GeneratedConflict[];
  coverageMatrix: DailyRuleCoverage[];
  compOffCredits: CompOffCreditEvent[];
}
