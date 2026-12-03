import { NextRequest, NextResponse } from "next/server";
import { applyMidMonthChange, type MidMonthChangeRequest } from "@/lib/engine";
import { prisma } from "@/lib/prisma";
import {
  loadDomainSnapshot,
  loadRosterEntriesFromDb,
  persistRosterValidation,
} from "@/lib/snapshot";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const payload = (await req.json()) as {
      change: MidMonthChangeRequest;
      dryRun?: boolean;
    };

    const roster = await prisma.roster.findUnique({ where: { id } });
    if (!roster) {
      return NextResponse.json({ error: "Roster not found" }, { status: 404 });
    }

    const [snapshot, currentEntries] = await Promise.all([
      loadDomainSnapshot(),
      loadRosterEntriesFromDb(roster.id),
    ]);

    const impact = applyMidMonthChange({
      year: roster.year,
      month: roster.month,
      snapshot,
      currentEntries,
      change: payload.change,
    });

    if (!payload.dryRun) {
      if (payload.change.type === "EMPLOYEE_UNAVAILABLE") {
        await prisma.leaveRequest.create({
          data: {
            employeeId: payload.change.employeeId,
            startDate: payload.change.startDate,
            endDate: payload.change.endDate,
            type: payload.change.leaveType,
            status: "APPROVED",
            reason: payload.change.reason ?? "Applied via Mid-Month Change Hub",
          },
        });
      } else if (payload.change.type === "BRAND_RULE_UPDATED") {
        const targetRuleId = payload.change.ruleId;
        const updatedRule = impact.updatedSnapshot.rules.find(
          (r) => r.id === targetRuleId
        );
        if (updatedRule) {
          await prisma.brandProcessRule.update({
            where: { id: updatedRule.id },
            data: {
              operatingMode: updatedRule.operatingMode,
              operatingDays: JSON.stringify(updatedRule.operatingDays),
              minStaffingDefault: updatedRule.minStaffingDefault,
              dateMinStaffingOverrides: JSON.stringify(
                updatedRule.dateMinStaffingOverrides
              ),
            },
          });
        }
      }

      await persistRosterValidation(
        roster.id,
        impact.updatedEntries,
        impact.afterConflicts
      );
    }

    return NextResponse.json({
      dryRun: Boolean(payload.dryRun),
      newlyIntroduced: impact.newlyIntroduced,
      resolved: impact.resolved,
      afterConflicts: impact.afterConflicts,
      gapRecommendations: impact.gapRecommendations,
      preservedMultiResourceProcesses: impact.preservedMultiResourceProcesses,
      autoAssignedCount: impact.autoAssignedCount,
    });
  } catch (error) {
    console.error("Apply change error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to apply change" },
      { status: 400 }
    );
  }
}
