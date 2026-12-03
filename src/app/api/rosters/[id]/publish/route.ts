import { NextRequest, NextResponse } from "next/server";
import { validateRoster } from "@/lib/engine";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, loadRosterEntriesFromDb } from "@/lib/snapshot";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { force?: boolean };

    const roster = await prisma.roster.findUnique({ where: { id } });
    if (!roster) {
      return NextResponse.json({ error: "Roster not found" }, { status: 404 });
    }

    const [snapshot, entries] = await Promise.all([
      loadDomainSnapshot(),
      loadRosterEntriesFromDb(roster.id),
    ]);

    const { conflicts } = validateRoster(
      roster.year,
      roster.month,
      snapshot,
      entries
    );
    const errors = conflicts.filter((c) => c.severity === "ERROR");

    if (errors.length > 0 && !body.force) {
      return NextResponse.json(
        {
          error: `Cannot publish cleanly: ${errors.length} hard constraint error(s) remain.`,
          hardErrorCount: errors.length,
          conflicts: errors.slice(0, 10),
        },
        { status: 409 }
      );
    }

    const updated = await prisma.roster.update({
      where: { id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    return NextResponse.json({ roster: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Publish failed" },
      { status: 400 }
    );
  }
}
