import { NextRequest, NextResponse } from "next/server";
import { entryKey, recommendBackupsForRuleDate, validateRoster } from "@/lib/engine";
import { getMonthDates } from "@/lib/engine/calendar";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, loadRosterEntriesFromDb } from "@/lib/snapshot";

export async function GET(req: NextRequest) {
  try {
    const year = Number(req.nextUrl.searchParams.get("year") ?? 2026);
    const month = Number(req.nextUrl.searchParams.get("month") ?? 12);

    const roster = await prisma.roster.findUnique({
      where: { year_month: { year, month } },
    });

    if (!roster) {
      return NextResponse.json({ roster: null, entries: [], conflicts: [], coverageMatrix: [], backupHints: {} });
    }

    const [snapshot, entries, compOffEvents] = await Promise.all([
      loadDomainSnapshot(),
      loadRosterEntriesFromDb(roster.id),
      prisma.compOffLedger.findMany({ where: { rosterId: roster.id } }),
    ]);

    const { conflicts, coverageMatrix } = validateRoster(
      year,
      month,
      snapshot,
      entries
    );

    // Attach top 3 backup recommendations per uncovered/understaffed rule-date key
    const monthDates = getMonthDates(year, month);
    const entryMap = new Map(entries.map((e) => [entryKey(e.employeeId, e.date), e]));
    const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
    const processMap = new Map(snapshot.processes.map((p) => [p.id, p]));
    const ruleMap = new Map(snapshot.rules.map((r) => [r.id, r]));

    const backupHints: Record<string, ReturnType<typeof recommendBackupsForRuleDate>> = {};
    for (const cov of coverageMatrix) {
      if (cov.status === "UNCOVERED" || cov.status === "UNDERSTAFFED") {
        const rule = ruleMap.get(cov.brandProcessRuleId);
        const brand = brandMap.get(cov.brandId);
        const proc = processMap.get(cov.processId);
        if (rule && brand && proc) {
          backupHints[`${cov.brandProcessRuleId}::${cov.date}`] =
            recommendBackupsForRuleDate({
              rule,
              brand,
              process: proc,
              dateStr: cov.date,
              snapshot,
              entryMap,
              monthDates,
            }).slice(0, 3);
        }
      }
    }

    return NextResponse.json({
      roster,
      entries,
      conflicts,
      coverageMatrix,
      compOffEvents,
      backupHints,
    });
  } catch (error) {
    console.error("Load roster error:", error);
    return NextResponse.json(
      { error: "Failed to load roster" },
      { status: 500 }
    );
  }
}
