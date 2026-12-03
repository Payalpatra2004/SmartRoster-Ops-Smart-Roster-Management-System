import { NextRequest, NextResponse } from "next/server";
import { holidayInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const holidays = await prisma.publicHoliday.findMany({
    include: { brandOverrides: true },
    orderBy: { date: "asc" },
  });
  return NextResponse.json(holidays);
}

export async function POST(req: NextRequest) {
  try {
    const body = holidayInputSchema.parse(await req.json());
    const holiday = await prisma.publicHoliday.upsert({
      where: { date: body.date },
      update: { name: body.name, isGlobal: body.isGlobal },
      create: { date: body.date, name: body.name, isGlobal: body.isGlobal },
    });

    await prisma.brandHolidayOverride.deleteMany({
      where: { publicHolidayId: holiday.id },
    });
    for (const ov of body.brandOverrides) {
      await prisma.brandHolidayOverride.create({
        data: {
          brandId: ov.brandId,
          publicHolidayId: holiday.id,
          appliesToBrand: ov.appliesToBrand,
        },
      });
    }

    const updated = await prisma.publicHoliday.findUnique({
      where: { id: holiday.id },
      include: { brandOverrides: true },
    });
    return NextResponse.json(updated, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid holiday payload" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.publicHoliday.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
