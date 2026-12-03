import { NextRequest, NextResponse } from "next/server";
import { leaveInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const leaves = await prisma.leaveRequest.findMany({
    orderBy: { startDate: "asc" },
  });
  return NextResponse.json(leaves);
}

export async function POST(req: NextRequest) {
  try {
    const body = leaveInputSchema.parse(await req.json());
    const created = await prisma.leaveRequest.create({
      data: {
        employeeId: body.employeeId,
        startDate: body.startDate,
        endDate: body.endDate,
        type: body.type,
        status: body.status,
        reason: body.reason ?? null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid leave payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = leaveInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Leave id required" }, { status: 400 });
    }
    const updated = await prisma.leaveRequest.update({
      where: { id: body.id },
      data: {
        employeeId: body.employeeId,
        startDate: body.startDate,
        endDate: body.endDate,
        type: body.type,
        status: body.status,
        reason: body.reason ?? null,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update leave" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.leaveRequest.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
