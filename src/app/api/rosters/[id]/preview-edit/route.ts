import { NextRequest, NextResponse } from "next/server";
import { previewEntryEdit, type EditAction } from "@/lib/engine";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, loadRosterEntriesFromDb } from "@/lib/snapshot";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const action = (await req.json()) as EditAction;

    const roster = await prisma.roster.findUnique({ where: { id } });
    if (!roster) {
      return NextResponse.json({ error: "Roster not found" }, { status: 404 });
    }

    const [snapshot, currentEntries] = await Promise.all([
      loadDomainSnapshot(),
      loadRosterEntriesFromDb(roster.id),
    ]);

    const preview = previewEntryEdit({
      year: roster.year,
      month: roster.month,
      snapshot,
      currentEntries,
      action,
    });

    return NextResponse.json({
      beforeCount: preview.beforeConflicts.length,
      afterCount: preview.afterConflicts.length,
      beforeErrors: preview.beforeConflicts.filter((c) => c.severity === "ERROR").length,
      afterErrors: preview.afterConflicts.filter((c) => c.severity === "ERROR").length,
      newlyIntroduced: preview.newlyIntroduced,
      resolved: preview.resolved,
      afterConflicts: preview.afterConflicts,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Preview failed" },
      { status: 400 }
    );
  }
}
