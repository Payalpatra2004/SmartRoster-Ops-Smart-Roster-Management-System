import { NextRequest, NextResponse } from "next/server";
import { previewEntryEdit, type EditAction } from "@/lib/engine";
import { prisma } from "@/lib/prisma";
import {
  loadDomainSnapshot,
  loadRosterEntriesFromDb,
  persistRosterValidation,
} from "@/lib/snapshot";

export async function PATCH(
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

    const result = previewEntryEdit({
      year: roster.year,
      month: roster.month,
      snapshot,
      currentEntries,
      action,
    });

    await persistRosterValidation(
      roster.id,
      result.afterEntries,
      result.afterConflicts
    );

    return NextResponse.json({
      entries: result.afterEntries,
      conflicts: result.afterConflicts,
      coverageMatrix: result.afterCoverage,
      newlyIntroduced: result.newlyIntroduced,
      resolved: result.resolved,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save edit" },
      { status: 400 }
    );
  }
}
