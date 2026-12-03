import type { DomainSnapshot } from "../src/lib/engine/types";

export const DEFAULT_SEED_YEAR = 2026;
export const DEFAULT_SEED_MONTH = 12;

export function buildRealisticSeedData() {
  const pods = [
    {
      id: "pod-alpha",
      name: "Pod Alpha",
      description: "D2C Wellness, Skincare & Beauty Accounts",
      leadEmployeeId: "emp-001",
    },
    {
      id: "pod-beta",
      name: "Pod Beta",
      description: "Apparel, Footwear & Lifestyle Brands",
      leadEmployeeId: "emp-011",
    },
    {
      id: "pod-gamma",
      name: "Pod Gamma",
      description: "Consumer Electronics, Fitness & Nutrition",
      leadEmployeeId: "emp-021",
    },
  ];

  const processes = [
    { id: "proc-cs", code: "CS", name: "Customer Support", description: "Inbound tickets, chat & voice support", isActive: true },
    { id: "proc-acc", code: "ACC", name: "Abandoned Cart Conversions", description: "Outbound cart recovery & checkout assist", isActive: true },
    { id: "proc-ret", code: "RETENTION", name: "Customer Retention", description: "Subscription saves, loyalty & repeat orders", isActive: true },
    { id: "proc-ndr", code: "NDR", name: "NDR Management", description: "Non-delivery report & courier re-attempt ops", isActive: true },
  ];

  const employees = [
    // Pod Alpha (10)
    { id: "emp-001", employeeCode: "EMP001", name: "Aarav Mehta", email: "aarav.mehta@ops.local", roleType: "POD_LEAD", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-002", employeeCode: "EMP002", name: "Karan Bhatia", email: "karan.bhatia@ops.local", roleType: "FLOATER", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [2], fixedOffDays: [], isActive: true },
    { id: "emp-003", employeeCode: "EMP003", name: "Neha Kapoor", email: "neha.kapoor@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "MORNING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-004", employeeCode: "EMP004", name: "Vikram Joshi", email: "vikram.joshi@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-005", employeeCode: "EMP005", name: "Ananya Rao", email: "ananya.rao@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [3], fixedOffDays: [], isActive: true },
    { id: "emp-006", employeeCode: "EMP006", name: "Kabir Sen", email: "kabir.sen@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-007", employeeCode: "EMP007", name: "Ishaan Malhotra", email: "ishaan.malhotra@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-008", employeeCode: "EMP008", name: "Tanvi Deshmukh", email: "tanvi.deshmukh@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [6], fixedOffDays: [], isActive: true },
    { id: "emp-009", employeeCode: "EMP009", name: "Ritesh Gupta", email: "ritesh.gupta@ops.local", roleType: "SPECIALIST", podId: "pod-alpha", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-010", employeeCode: "EMP010", name: "Sanya Kapoor", email: "sanya.kapoor@ops.local", roleType: "FLOATER", podId: "pod-alpha", defaultShift: "EVENING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [4], fixedOffDays: [], isActive: true },

    // Pod Beta (10)
    { id: "emp-011", employeeCode: "EMP011", name: "Priya Nair", email: "priya.nair@ops.local", roleType: "POD_LEAD", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-012", employeeCode: "EMP012", name: "Manish Tiwari", email: "manish.tiwari@ops.local", roleType: "FLOATER", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [2], fixedOffDays: [], isActive: true },
    { id: "emp-013", employeeCode: "EMP013", name: "Diya Menon", email: "diya.menon@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-014", employeeCode: "EMP014", name: "Siddharth Verma", email: "siddharth.verma@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-015", employeeCode: "EMP015", name: "Meera Iyer", email: "meera.iyer@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "EVENING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [5], fixedOffDays: [], isActive: true },
    { id: "emp-016", employeeCode: "EMP016", name: "Arjun Das", email: "arjun.das@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-017", employeeCode: "EMP017", name: "Pooja Sharma", email: "pooja.sharma@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-018", employeeCode: "EMP018", name: "Nikhil Bansal", email: "nikhil.bansal@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [5], fixedOffDays: [], isActive: true },
    { id: "emp-019", employeeCode: "EMP019", name: "Sneha Pillai", email: "sneha.pillai@ops.local", roleType: "SPECIALIST", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-020", employeeCode: "EMP020", name: "Varun Khanna", email: "varun.khanna@ops.local", roleType: "FLOATER", podId: "pod-beta", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [3], fixedOffDays: [], isActive: true },

    // Pod Gamma (10)
    { id: "emp-021", employeeCode: "EMP021", name: "Rohan Kulkarni", email: "rohan.kulkarni@ops.local", roleType: "POD_LEAD", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-022", employeeCode: "EMP022", name: "Nisha Agarwal", email: "nisha.agarwal@ops.local", roleType: "FLOATER", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [1], fixedOffDays: [], isActive: true },
    { id: "emp-023", employeeCode: "EMP023", name: "Tarun Gill", email: "tarun.gill@ops.local", roleType: "SPECIALIST", podId: "pod-gamma", defaultShift: "MORNING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-024", employeeCode: "EMP024", name: "Swati Mishra", email: "swati.mishra@ops.local", roleType: "SPECIALIST", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-025", employeeCode: "EMP025", name: "Devika Bose", email: "devika.bose@ops.local", roleType: "SPECIALIST", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [0], fixedOffDays: [], isActive: true },
    { id: "emp-026", employeeCode: "EMP026", name: "Harsh Vardhan", email: "harsh.vardhan@ops.local", roleType: "SPECIALIST", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [4], fixedOffDays: [], isActive: true },
    { id: "emp-027", employeeCode: "EMP027", name: "Komal Tiwari", email: "komal.tiwari@ops.local", roleType: "SPECIALIST", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [6], fixedOffDays: [], isActive: true },
    { id: "emp-028", employeeCode: "EMP028", name: "Shreya Chatterjee", email: "shreya.chatterjee@ops.local", roleType: "FLOATER", podId: "pod-gamma", defaultShift: "EVENING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [3], fixedOffDays: [], isActive: true },
    { id: "emp-029", employeeCode: "EMP029", name: "Aditya Saxena", email: "aditya.saxena@ops.local", roleType: "FLOATER", podId: "pod-gamma", defaultShift: "MORNING", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [5], fixedOffDays: [], isActive: true },
    { id: "emp-030", employeeCode: "EMP030", name: "Ritu Chauhan", email: "ritu.chauhan@ops.local", roleType: "FLOATER", podId: "pod-gamma", defaultShift: "GENERAL", weeklyOffsPerWeek: 1, maxConsecutiveDays: 6, dailyCapacity: 1.0, preferredOffDays: [6], fixedOffDays: [], isActive: true },
  ] as const;

  // 15 Brands: 12 Single-Resource (80%) + 3 Multi-Resource (20%)
  const brands = [
    // 12 Single-Resource Brands
    { id: "br-01", code: "GLOW", name: "GlowHerb", podId: "pod-alpha", isActive: true },
    { id: "br-02", code: "PURE", name: "PureVeda", podId: "pod-alpha", isActive: true },
    { id: "br-03", code: "SKIN", name: "SkinCraft", podId: "pod-alpha", isActive: true },
    { id: "br-04", code: "LUMI", name: "LumiCare", podId: "pod-alpha", isActive: true },
    { id: "br-05", code: "ZEST", name: "ZestLeaf", podId: "pod-alpha", isActive: true },
    { id: "br-06", code: "THRD", name: "ThreadCraft", podId: "pod-beta", isActive: true },
    { id: "br-07", code: "URBN", name: "UrbanLoom", podId: "pod-beta", isActive: true },
    { id: "br-08", code: "SOLE", name: "SoleStride", podId: "pod-beta", isActive: true },
    { id: "br-09", code: "KNIT", name: "KnitCo", podId: "pod-beta", isActive: true },
    { id: "br-10", code: "DRAP", name: "DrapeHouse", podId: "pod-beta", isActive: true },
    { id: "br-11", code: "VOLT", name: "VoltFuel", podId: "pod-gamma", isActive: true },
    { id: "br-12", code: "NUTR", name: "NutriPulse", podId: "pod-gamma", isActive: true },

    // 3 Multi-Resource Brands (20%)
    { id: "br-13", code: "VELO", name: "Velora Skin", podId: "pod-alpha", isActive: true },
    { id: "br-14", code: "KNTX", name: "Kinetix Gear", podId: "pod-beta", isActive: true },
    { id: "br-15", code: "AURA", name: "Aura Botanics", podId: "pod-gamma", isActive: true },
  ];

  const rules = [
    // Single-resource rules (diverse calendars & multi-process within same brand)
    { id: "rule-01-cs", brandId: "br-01", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "MORNING" },
    { id: "rule-01-acc", brandId: "br-01", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "MORNING" },

    { id: "rule-02-cs", brandId: "br-02", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-02-ndr", brandId: "br-02", processId: "proc-ndr", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    { id: "rule-03-cs", brandId: "br-03", processId: "proc-cs", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-03-ret", brandId: "br-03", processId: "proc-ret", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    // Cross-brand pair 1 (BR-04 + BR-05 managed by EMP006)
    { id: "rule-04-cs", brandId: "br-04", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-05-cs", brandId: "br-05", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-05-acc", brandId: "br-05", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    { id: "rule-06-cs", brandId: "br-06", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-06-ndr", brandId: "br-06", processId: "proc-ndr", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    { id: "rule-07-cs", brandId: "br-07", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-07-acc", brandId: "br-07", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    { id: "rule-08-cs", brandId: "br-08", processId: "proc-cs", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "EVENING" },
    { id: "rule-08-ndr", brandId: "br-08", processId: "proc-ndr", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "EVENING" },

    // Cross-brand pair 2 (BR-09 + BR-10 managed by EMP016)
    { id: "rule-09-cs", brandId: "br-09", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-10-cs", brandId: "br-10", processId: "proc-cs", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-10-acc", brandId: "br-10", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    { id: "rule-11-cs", brandId: "br-11", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "MORNING" },
    { id: "rule-11-ndr", brandId: "br-11", processId: "proc-ndr", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "MORNING" },

    { id: "rule-12-cs", brandId: "br-12", processId: "proc-cs", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-12-acc", brandId: "br-12", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-12-ret", brandId: "br-12", processId: "proc-ret", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    // Multi-resource Brand 1: Velora Skin (3 employees, distinct split processes + distinct calendars)
    { id: "rule-13-cs", brandId: "br-13", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-13-acc", brandId: "br-13", processId: "proc-acc", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-13-ndr", brandId: "br-13", processId: "proc-ndr", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    // Multi-resource Brand 2: Kinetix Gear (3 employees, shared CS + Monday=2 override + split ACC/RET)
    { id: "rule-14-cs", brandId: "br-14", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: { "1": 2 }, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-14-acc", brandId: "br-14", processId: "proc-acc", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-14-ret", brandId: "br-14", processId: "proc-ret", operatingMode: "MON_SAT_EXCEPT_PH", operatingDays: [1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },

    // Multi-resource Brand 3: Aura Botanics (3 employees, shared CS + dedicated NDR)
    { id: "rule-15-cs", brandId: "br-15", processId: "proc-cs", operatingMode: "365_DAYS", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: false, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
    { id: "rule-15-ndr", brandId: "br-15", processId: "proc-ndr", operatingMode: "DAILY_EXCEPT_PH", operatingDays: [0,1,2,3,4,5,6], observesPublicHolidays: true, minStaffingDefault: 1, dayOfWeekMinStaffing: {}, dateMinStaffingOverrides: {}, shiftSlot: "GENERAL" },
  ] as const;

  const allocations = [
    // Single-resource allocations
    { id: "alloc-01", employeeId: "emp-003", brandProcessRuleId: "rule-01-cs", shiftSlot: "MORNING", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-02", employeeId: "emp-003", brandProcessRuleId: "rule-01-acc", shiftSlot: "MORNING", capacityWeight: 0.4, isPrimary: true },

    { id: "alloc-03", employeeId: "emp-004", brandProcessRuleId: "rule-02-cs", shiftSlot: "GENERAL", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-04", employeeId: "emp-004", brandProcessRuleId: "rule-02-ndr", shiftSlot: "GENERAL", capacityWeight: 0.4, isPrimary: true },

    { id: "alloc-05", employeeId: "emp-005", brandProcessRuleId: "rule-03-cs", shiftSlot: "GENERAL", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-06", employeeId: "emp-005", brandProcessRuleId: "rule-03-ret", shiftSlot: "GENERAL", capacityWeight: 0.4, isPrimary: true },

    // Cross-brand Specialist EMP006 (LumiCare + ZestLeaf)
    { id: "alloc-07", employeeId: "emp-006", brandProcessRuleId: "rule-04-cs", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: true },
    { id: "alloc-08", employeeId: "emp-006", brandProcessRuleId: "rule-05-cs", shiftSlot: "GENERAL", capacityWeight: 0.3, isPrimary: true },
    { id: "alloc-09", employeeId: "emp-006", brandProcessRuleId: "rule-05-acc", shiftSlot: "GENERAL", capacityWeight: 0.2, isPrimary: true },

    { id: "alloc-10", employeeId: "emp-013", brandProcessRuleId: "rule-06-cs", shiftSlot: "GENERAL", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-11", employeeId: "emp-013", brandProcessRuleId: "rule-06-ndr", shiftSlot: "GENERAL", capacityWeight: 0.4, isPrimary: true },

    { id: "alloc-12", employeeId: "emp-014", brandProcessRuleId: "rule-07-cs", shiftSlot: "GENERAL", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-13", employeeId: "emp-014", brandProcessRuleId: "rule-07-acc", shiftSlot: "GENERAL", capacityWeight: 0.4, isPrimary: true },

    { id: "alloc-14", employeeId: "emp-015", brandProcessRuleId: "rule-08-cs", shiftSlot: "EVENING", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-15", employeeId: "emp-015", brandProcessRuleId: "rule-08-ndr", shiftSlot: "EVENING", capacityWeight: 0.4, isPrimary: true },

    // Cross-brand Specialist EMP016 (KnitCo + DrapeHouse)
    { id: "alloc-16", employeeId: "emp-016", brandProcessRuleId: "rule-09-cs", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: true },
    { id: "alloc-17", employeeId: "emp-016", brandProcessRuleId: "rule-10-cs", shiftSlot: "GENERAL", capacityWeight: 0.3, isPrimary: true },
    { id: "alloc-18", employeeId: "emp-016", brandProcessRuleId: "rule-10-acc", shiftSlot: "GENERAL", capacityWeight: 0.2, isPrimary: true },

    { id: "alloc-19", employeeId: "emp-023", brandProcessRuleId: "rule-11-cs", shiftSlot: "MORNING", capacityWeight: 0.6, isPrimary: true },
    { id: "alloc-20", employeeId: "emp-023", brandProcessRuleId: "rule-11-ndr", shiftSlot: "MORNING", capacityWeight: 0.4, isPrimary: true },

    { id: "alloc-21", employeeId: "emp-024", brandProcessRuleId: "rule-12-cs", shiftSlot: "GENERAL", capacityWeight: 0.4, isPrimary: true },
    { id: "alloc-22", employeeId: "emp-024", brandProcessRuleId: "rule-12-acc", shiftSlot: "GENERAL", capacityWeight: 0.3, isPrimary: true },
    { id: "alloc-23", employeeId: "emp-024", brandProcessRuleId: "rule-12-ret", shiftSlot: "GENERAL", capacityWeight: 0.3, isPrimary: true },

    // Multi-resource 1: Velora Skin (3 separate specialists)
    { id: "alloc-24", employeeId: "emp-007", brandProcessRuleId: "rule-13-cs", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-25", employeeId: "emp-008", brandProcessRuleId: "rule-13-acc", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-26", employeeId: "emp-009", brandProcessRuleId: "rule-13-ndr", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },

    // Multi-resource 2: Kinetix Gear (2 sharing CS + 1 on ACC/RET)
    { id: "alloc-27", employeeId: "emp-017", brandProcessRuleId: "rule-14-cs", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-28", employeeId: "emp-018", brandProcessRuleId: "rule-14-cs", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-29", employeeId: "emp-019", brandProcessRuleId: "rule-14-acc", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: true },
    { id: "alloc-30", employeeId: "emp-019", brandProcessRuleId: "rule-14-ret", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: true },

    // Multi-resource 3: Aura Botanics (2 sharing CS + 1 on NDR)
    { id: "alloc-31", employeeId: "emp-025", brandProcessRuleId: "rule-15-cs", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-32", employeeId: "emp-026", brandProcessRuleId: "rule-15-cs", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },
    { id: "alloc-33", employeeId: "emp-027", brandProcessRuleId: "rule-15-ndr", shiftSlot: "GENERAL", capacityWeight: 1.0, isPrimary: true },

    // Pre-trained secondary backups (isPrimary: false) for Floaters
    { id: "alloc-bk-01", employeeId: "emp-002", brandProcessRuleId: "rule-01-cs", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: false },
    { id: "alloc-bk-02", employeeId: "emp-002", brandProcessRuleId: "rule-02-cs", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: false },
    { id: "alloc-bk-03", employeeId: "emp-012", brandProcessRuleId: "rule-06-cs", shiftSlot: "GENERAL", capacityWeight: 0.5, isPrimary: false },
    { id: "alloc-bk-04", employeeId: "emp-028", brandProcessRuleId: "rule-08-cs", shiftSlot: "EVENING", capacityWeight: 0.5, isPrimary: false },
    { id: "alloc-bk-05", employeeId: "emp-029", brandProcessRuleId: "rule-11-cs", shiftSlot: "MORNING", capacityWeight: 0.5, isPrimary: false },
  ] as const;

  const holidays = [
    {
      id: "hol-xmas",
      date: "2026-12-25",
      name: "Christmas Day",
      isGlobal: true,
      brandOverrides: [
        // PureVeda stays open on Christmas as a brand-specific holiday exception
        { brandId: "br-02", appliesToBrand: false },
      ],
    },
    {
      id: "hol-ny",
      date: "2026-12-31",
      name: "Year-End Operations Holiday",
      isGlobal: true,
      brandOverrides: [],
    },
  ];

  const leaves = [
    {
      id: "lv-01",
      employeeId: "emp-004",
      startDate: "2026-12-10",
      endDate: "2026-12-11",
      type: "PLANNED_LEAVE",
      status: "APPROVED",
      reason: "Family wedding (PureVeda single-resource cover needed)",
    },
    {
      id: "lv-02",
      employeeId: "emp-017",
      startDate: "2026-12-16",
      endDate: "2026-12-16",
      type: "PLANNED_LEAVE",
      status: "APPROVED",
      reason: "Personal leave (Kinetix CS covered by co-owner Nikhil)",
    },
    {
      id: "lv-03",
      employeeId: "emp-008",
      startDate: "2026-12-18",
      endDate: "2026-12-18",
      type: "COMP_OFF",
      status: "APPROVED",
      reason: "Approved Comp-Off redemption",
    },
    {
      id: "lv-04",
      employeeId: "emp-023",
      startDate: "2026-12-22",
      endDate: "2026-12-22",
      type: "PLANNED_LEAVE",
      status: "APPROVED",
      reason: "Medical appointment (VoltFuel Morning cover needed)",
    },
  ] as const;

  const snapshot: DomainSnapshot = {
    pods: pods.map((p) => ({ ...p })),
    employees: employees.map((e) => ({
      ...e,
      preferredOffDays: [...e.preferredOffDays],
      fixedOffDays: [...e.fixedOffDays],
    })),
    brands: brands.map((b) => ({ ...b })),
    processes: processes.map((p) => ({ ...p })),
    rules: rules.map((r) => ({
      ...r,
      operatingDays: [...r.operatingDays],
      dayOfWeekMinStaffing: { ...r.dayOfWeekMinStaffing },
      dateMinStaffingOverrides: { ...r.dateMinStaffingOverrides },
    })),
    allocations: allocations.map((a) => ({ ...a })),
    holidays: holidays.map((h) => ({
      ...h,
      brandOverrides: h.brandOverrides.map((o) => ({ ...o })),
    })),
    leaves: leaves.map((l) => ({ ...l })),
  };

  return snapshot;
}
