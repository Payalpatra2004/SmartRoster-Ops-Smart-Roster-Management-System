import { NextRequest, NextResponse } from "next/server";
import { employeeInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const employees = await prisma.employee.findMany({
    orderBy: { employeeCode: "asc" },
  });
  return NextResponse.json(employees);
}

export async function POST(req: NextRequest) {
  try {
    const body = employeeInputSchema.parse(await req.json());
    const created = await prisma.employee.create({
      data: {
        employeeCode: body.employeeCode,
        name: body.name,
        email: body.email,
        roleType: body.roleType,
        podId: body.podId,
        defaultShift: body.defaultShift,
        weeklyOffsPerWeek: body.weeklyOffsPerWeek,
        maxConsecutiveDays: body.maxConsecutiveDays,
        dailyCapacity: body.dailyCapacity,
        preferredOffDays: JSON.stringify(body.preferredOffDays),
        fixedOffDays: JSON.stringify(body.fixedOffDays),
        isActive: body.isActive,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid employee data" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = employeeInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Employee id required" }, { status: 400 });
    }
    const updated = await prisma.employee.update({
      where: { id: body.id },
      data: {
        employeeCode: body.employeeCode,
        name: body.name,
        email: body.email,
        roleType: body.roleType,
        podId: body.podId,
        defaultShift: body.defaultShift,
        weeklyOffsPerWeek: body.weeklyOffsPerWeek,
        maxConsecutiveDays: body.maxConsecutiveDays,
        dailyCapacity: body.dailyCapacity,
        preferredOffDays: JSON.stringify(body.preferredOffDays),
        fixedOffDays: JSON.stringify(body.fixedOffDays),
        isActive: body.isActive,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update employee" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.employee.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
