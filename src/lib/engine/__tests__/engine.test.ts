import { describe, expect, it } from "vitest";
import { buildRealisticSeedData } from "../../../../prisma/seed-data";
import {
  applyMidMonthChange,
  entryKey,
  evaluateRuleOnDate,
  generateMonthlyRoster,
  previewEntryEdit,
  validateRoster,
} from "../index";

describe("Smart Roster Engine", () => {
  it("evaluates operating calendars, public holiday overrides, and day-of-week staffing overrides", () => {
    const snapshot = buildRealisticSeedData();

    // BR-01 GlowHerb CS = 365_DAYS (open on Sunday 2026-12-06 and Christmas 2026-12-25)
    const glowCs = snapshot.rules.find((r) => r.id === "rule-01-cs")!;
    expect(evaluateRuleOnDate(glowCs, "2026-12-06", snapshot.holidays).operating).toBe(true);
    expect(evaluateRuleOnDate(glowCs, "2026-12-25", snapshot.holidays).operating).toBe(true);

    // BR-03 SkinCraft CS = DAILY_EXCEPT_PH (open Sunday, closed on Christmas)
    const skinCs = snapshot.rules.find((r) => r.id === "rule-03-cs")!;
    expect(evaluateRuleOnDate(skinCs, "2026-12-06", snapshot.holidays).operating).toBe(true);
    expect(evaluateRuleOnDate(skinCs, "2026-12-25", snapshot.holidays).operating).toBe(false);

    // BR-02 PureVeda CS = MON_SAT_EXCEPT_PH WITH override appliesToBrand=false on Christmas
    const pureCs = snapshot.rules.find((r) => r.id === "rule-02-cs")!;
    expect(evaluateRuleOnDate(pureCs, "2026-12-06", snapshot.holidays).operating).toBe(false);
    expect(evaluateRuleOnDate(pureCs, "2026-12-25", snapshot.holidays).operating).toBe(true);
    expect(evaluateRuleOnDate(pureCs, "2026-12-31", snapshot.holidays).operating).toBe(false);

    // BR-14 Kinetix CS Monday min staffing = 2, Tuesday = 1
    const kinetixCs = snapshot.rules.find((r) => r.id === "rule-14-cs")!;
    expect(evaluateRuleOnDate(kinetixCs, "2026-12-07", snapshot.holidays).minRequired).toBe(2); // Monday
    expect(evaluateRuleOnDate(kinetixCs, "2026-12-08", snapshot.holidays).minRequired).toBe(1); // Tuesday
  });

  it("generates full 30-employee monthly roster, detects strict gaps, and resolves via auto-backups", () => {
    const snapshot = buildRealisticSeedData();

    const strictRoster = generateMonthlyRoster({
      year: 2026,
      month: 12,
      snapshot,
      autoAssignBackups: false,
    });

    // 30 employees * 31 days = 930 entries
    expect(strictRoster.entries).toHaveLength(930);
    // Strict mode surfaces PureVeda leave gap (emp-004 on Dec 10-11) & 365-day single-owner weekly-off gaps
    expect(
      strictRoster.conflicts.some(
        (c) => c.code === "LEAVE_COVERAGE_CONFLICT" && c.date === "2026-12-10"
      )
    ).toBe(true);

    // Comp-Off earned by employees working on Christmas / Year-End PH
    expect(strictRoster.compOffCredits.length).toBeGreaterThan(0);

    // Auto-backup mode fills uncovered slots with Floaters/Pod Leads
    const backedRoster = generateMonthlyRoster({
      year: 2026,
      month: 12,
      snapshot,
      autoAssignBackups: true,
    });

    const strictErrors = strictRoster.conflicts.filter((c) => c.severity === "ERROR").length;
    const backedErrors = backedRoster.conflicts.filter((c) => c.severity === "ERROR").length;
    expect(strictErrors).toBeGreaterThan(0);
    expect(backedErrors).toBe(0);
  });

  it("detects INCOMPATIBLE_SHIFT, CAPACITY_EXCEEDED, CONSECUTIVE_DAYS_EXCEEDED, MISSING_WEEKLY_OFF, and CROSS_BRAND_CASCADE", () => {
    const snapshot = buildRealisticSeedData();
    const result = generateMonthlyRoster({
      year: 2026,
      month: 12,
      snapshot,
      autoAssignBackups: true,
    });

    const entries = result.entries.map((e) => ({
      ...e,
      assignments: [...e.assignments],
    }));
    const map = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));

    // 1. Force incompatible shift + capacity overload on emp-003 on 2026-12-09
    const e3 = map.get(entryKey("emp-003", "2026-12-09"))!;
    e3.dayStatus = "WORKING";
    e3.assignments = [
      ...e3.assignments,
      {
        brandId: "br-08",
        brandName: "SoleStride",
        brandCode: "SOLE",
        processId: "proc-cs",
        processCode: "CS",
        brandProcessRuleId: "rule-08-cs",
        shiftSlot: "EVENING",
        capacityWeight: 0.8,
        isBackup: true,
      },
    ];

    // 2. Force 7 consecutive working days (Dec 1..7) on emp-004 -> consecutive & missing weekly off
    for (let d = 1; d <= 7; d++) {
      const dateStr = `2026-12-0${d}`;
      const e4 = map.get(entryKey("emp-004", dateStr))!;
      e4.dayStatus = "WORKING";
      e4.shiftSlot = "GENERAL";
      if (e4.assignments.length === 0) {
        e4.assignments = [
          {
            brandId: "br-02",
            brandName: "PureVeda",
            brandCode: "PURE",
            processId: "proc-cs",
            processCode: "CS",
            brandProcessRuleId: "rule-02-cs",
            shiftSlot: "GENERAL",
            capacityWeight: 0.6,
            isBackup: false,
          },
        ];
      }
    }

    // 3. Force cross-brand specialist emp-006 (LumiCare + ZestLeaf) unavailable on 2026-12-15
    const e6 = map.get(entryKey("emp-006", "2026-12-15"))!;
    e6.dayStatus = "UNAVAILABLE";
    e6.shiftSlot = null;
    e6.assignments = [];

    const validated = validateRoster(2026, 12, snapshot, entries);
    const codes = new Set(validated.conflicts.map((c) => c.code));

    expect(codes.has("INCOMPATIBLE_SHIFT")).toBe(true);
    expect(codes.has("CAPACITY_EXCEEDED")).toBe(true);
    expect(codes.has("CONSECUTIVE_DAYS_EXCEEDED")).toBe(true);
    expect(codes.has("MISSING_WEEKLY_OFF")).toBe(true);
    expect(codes.has("CROSS_BRAND_CASCADE")).toBe(true);
  });

  it("handles Scenario A: single-resource brand owner unavailability with ranked backups and targeted auto-heal", () => {
    const snapshot = buildRealisticSeedData();
    const initial = generateMonthlyRoster({
      year: 2026,
      month: 12,
      snapshot,
      autoAssignBackups: true,
    });

    // Ensure emp-003 (GlowHerb sole owner) was working on Tuesday 2026-12-15
    const baseEntries = initial.entries.map((e) => ({
      ...e,
      assignments: [...e.assignments],
    }));

    // Flag without auto-assign first
    const impactFlagged = applyMidMonthChange({
      year: 2026,
      month: 12,
      snapshot,
      currentEntries: baseEntries,
      change: {
        type: "EMPLOYEE_UNAVAILABLE",
        employeeId: "emp-003",
        startDate: "2026-12-15",
        endDate: "2026-12-15",
        leaveType: "UNAVAILABLE",
        reason: "Sudden sick leave",
        autoAssignBackups: false,
      },
    });

    const glowGaps = impactFlagged.gapRecommendations.filter(
      (g) => g.brandId === "br-01" && g.date === "2026-12-15"
    );
    expect(glowGaps.length).toBeGreaterThanOrEqual(1);
    expect(glowGaps[0].recommendedBackups.length).toBeGreaterThanOrEqual(1);

    // Verify 1-click backup preview resolves the gap
    const topBackup = glowGaps[0].recommendedBackups[0];
    const preview = previewEntryEdit({
      year: 2026,
      month: 12,
      snapshot: impactFlagged.updatedSnapshot,
      currentEntries: impactFlagged.updatedEntries,
      action: {
        type: "ASSIGN_BACKUP",
        backupEmployeeId: topBackup.employeeId,
        brandProcessRuleId: glowGaps[0].brandProcessRuleId,
        date: "2026-12-15",
      },
    });
    expect(preview.resolved.length).toBeGreaterThanOrEqual(1);
    expect(preview.newlyIntroduced.filter((c) => c.severity === "ERROR")).toHaveLength(0);
  });

  it("handles Scenario B: 1 of 3 multi-resource brand employees unavailable preserves shared CS on normal days and flags understaffed Monday", () => {
    const snapshot = buildRealisticSeedData();
    const initial = generateMonthlyRoster({
      year: 2026,
      month: 12,
      snapshot,
      autoAssignBackups: true,
    });

    // Make sure both emp-017 and emp-018 are working on Monday 2026-12-14 (min=2) and Thursday 2026-12-17 (min=1)
    const testEntries = initial.entries.map((e) => ({
      ...e,
      assignments: [...e.assignments],
    }));
    const entryMap = new Map(
      testEntries.map((e) => [entryKey(e.employeeId, e.date), e])
    );

    for (const empId of ["emp-017", "emp-018"]) {
      for (const dateStr of ["2026-12-14", "2026-12-17"]) {
        const entry = entryMap.get(entryKey(empId, dateStr))!;
        entry.dayStatus = "WORKING";
        entry.shiftSlot = "GENERAL";
        entry.assignments = [
          {
            brandId: "br-14",
            brandName: "Kinetix Gear",
            brandCode: "KNTX",
            processId: "proc-cs",
            processCode: "CS",
            brandProcessRuleId: "rule-14-cs",
            shiftSlot: "GENERAL",
            capacityWeight: 1.0,
            isBackup: false,
          },
        ];
      }
    }

    // 1. Unavailability on Thursday 2026-12-17 (minRequired=1): remaining employee emp-018 maintains coverage!
    const thursdayImpact = applyMidMonthChange({
      year: 2026,
      month: 12,
      snapshot,
      currentEntries: testEntries,
      change: {
        type: "EMPLOYEE_UNAVAILABLE",
        employeeId: "emp-017",
        startDate: "2026-12-17",
        endDate: "2026-12-17",
        leaveType: "UNAVAILABLE",
        autoAssignBackups: false,
      },
    });
    expect(
      thursdayImpact.preservedMultiResourceProcesses.some(
        (p) => p.brandName === "Kinetix Gear" && p.processCode === "CS" && p.date === "2026-12-17"
      )
    ).toBe(true);
    expect(
      thursdayImpact.gapRecommendations.filter((g) => g.brandId === "br-14")
    ).toHaveLength(0);

    // 2. Unavailability on Monday 2026-12-14 (minRequired=2): remaining 1 employee is UNDERSTAFFED (1/2)
    const mondayImpact = applyMidMonthChange({
      year: 2026,
      month: 12,
      snapshot,
      currentEntries: testEntries,
      change: {
        type: "EMPLOYEE_UNAVAILABLE",
        employeeId: "emp-017",
        startDate: "2026-12-14",
        endDate: "2026-12-14",
        leaveType: "UNAVAILABLE",
        autoAssignBackups: false,
      },
    });
    const mondayGap = mondayImpact.gapRecommendations.find(
      (g) => g.brandId === "br-14" && g.date === "2026-12-14"
    );
    expect(mondayGap).toBeDefined();
    expect(mondayGap?.status).toBe("UNDERSTAFFED");
    expect(mondayGap?.actualCount).toBe(1);
    expect(mondayGap?.minRequired).toBe(2);
  });
});
