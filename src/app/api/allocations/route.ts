import { NextRequest, NextResponse } from "next/server";
import { allocationInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const allocations = await prisma.resourceAllocation.findMany();
  return NextResponse.json(allocations);
}

export async function POST(req: NextRequest) {
  try {
    const body = allocationInputSchema.parse(await req.json());
    const created = await prisma.resourceAllocation.create({
      data: {
        employeeId: body.employeeId,
        brandProcessRuleId: body.brandProcessRuleId,
        shiftSlot: body.shiftSlot,
        capacityWeight: body.capacityWeight,
        isPrimary: body.isPrimary,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid allocation payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = allocationInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Allocation id required" }, { status: 400 });
    }
    const updated = await prisma.resourceAllocation.update({
      where: { id: body.id },
      data: {
        employeeId: body.employeeId,
        brandProcessRuleId: body.brandProcessRuleId,
        shiftSlot: body.shiftSlot,
        capacityWeight: body.capacityWeight,
        isPrimary: body.isPrimary,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update allocation" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.resourceAllocation.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
