import { NextRequest, NextResponse } from "next/server";
import { ruleInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const rules = await prisma.brandProcessRule.findMany();
  return NextResponse.json(rules);
}

export async function POST(req: NextRequest) {
  try {
    const body = ruleInputSchema.parse(await req.json());
    const created = await prisma.brandProcessRule.create({
      data: {
        brandId: body.brandId,
        processId: body.processId,
        operatingMode: body.operatingMode,
        operatingDays: JSON.stringify(body.operatingDays),
        observesPublicHolidays: body.observesPublicHolidays,
        minStaffingDefault: body.minStaffingDefault,
        dayOfWeekMinStaffing: JSON.stringify(body.dayOfWeekMinStaffing),
        dateMinStaffingOverrides: JSON.stringify(body.dateMinStaffingOverrides),
        shiftSlot: body.shiftSlot,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid rule payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = ruleInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Rule id required" }, { status: 400 });
    }
    const updated = await prisma.brandProcessRule.update({
      where: { id: body.id },
      data: {
        brandId: body.brandId,
        processId: body.processId,
        operatingMode: body.operatingMode,
        operatingDays: JSON.stringify(body.operatingDays),
        observesPublicHolidays: body.observesPublicHolidays,
        minStaffingDefault: body.minStaffingDefault,
        dayOfWeekMinStaffing: JSON.stringify(body.dayOfWeekMinStaffing),
        dateMinStaffingOverrides: JSON.stringify(body.dateMinStaffingOverrides),
        shiftSlot: body.shiftSlot,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update rule" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.brandProcessRule.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
