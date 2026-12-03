import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadDomainSnapshot } from "@/lib/snapshot";

export async function GET() {
  try {
    const snapshot = await loadDomainSnapshot();
    const ledger = await prisma.compOffLedger.groupBy({
      by: ["employeeId"],
      _sum: { delta: true },
    });
    const compOffBalances: Record<string, number> = {};
    for (const row of ledger) {
      compOffBalances[row.employeeId] = row._sum.delta ?? 0;
    }

    return NextResponse.json({
      ...snapshot,
      compOffBalances,
    });
  } catch (error) {
    console.error("Bootstrap error:", error);
    return NextResponse.json(
      { error: "Failed to load master data" },
      { status: 500 }
    );
  }
}
