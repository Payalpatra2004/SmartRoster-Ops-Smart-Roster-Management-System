import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateMonthlyRoster } from "@/lib/engine";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot, persistRosterValidation } from "@/lib/snapshot";

const generateSchema = z.object({
  year: z.number().int().min(2024).max(2035),
  month: z.number().int().min(1).max(12),
  autoAssignBackups: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = generateSchema.parse(await req.json());
    const snapshot = await loadDomainSnapshot();
    const generated = generateMonthlyRoster({
      year: body.year,
      month: body.month,
      snapshot,
      autoAssignBackups: body.autoAssignBackups,
    });

    const roster = await prisma.roster.upsert({
      where: { year_month: { year: body.year, month: body.month } },
      update: {
        status: "DRAFT",
        autoAssignBackups: body.autoAssignBackups,
        generatedAt: new Date(),
        publishedAt: null,
      },
      create: {
        year: body.year,
        month: body.month,
        status: "DRAFT",
        autoAssignBackups: body.autoAssignBackups,
      },
    });

    await persistRosterValidation(
      roster.id,
      generated.entries,
      generated.conflicts
    );

    // Replace earned comp-off accruals for this roster
    await prisma.compOffLedger.deleteMany({
      where: { rosterId: roster.id, delta: { gt: 0 } },
    });
    if (generated.compOffCredits.length > 0) {
      await prisma.compOffLedger.createMany({
        data: generated.compOffCredits.map((c) => ({
          employeeId: c.employeeId,
          rosterId: roster.id,
          eventDate: c.eventDate,
          delta: c.delta,
          reason: c.reason,
        })),
      });
    }

    return NextResponse.json({
      roster,
      entries: generated.entries,
      conflicts: generated.conflicts,
      coverageMatrix: generated.coverageMatrix,
      compOffCredits: generated.compOffCredits,
    });
  } catch (error) {
    console.error("Generate roster error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate roster" },
      { status: 400 }
    );
  }
}
