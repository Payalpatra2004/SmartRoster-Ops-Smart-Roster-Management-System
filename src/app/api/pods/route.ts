import { NextRequest, NextResponse } from "next/server";
import { podInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const pods = await prisma.pod.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(pods);
}

export async function POST(req: NextRequest) {
  try {
    const body = podInputSchema.parse(await req.json());
    const created = await prisma.pod.create({
      data: {
        name: body.name,
        description: body.description ?? null,
        leadEmployeeId: body.leadEmployeeId ?? null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid pod payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = podInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Pod id required" }, { status: 400 });
    }
    const updated = await prisma.pod.update({
      where: { id: body.id },
      data: {
        name: body.name,
        description: body.description ?? null,
        leadEmployeeId: body.leadEmployeeId ?? null,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update pod" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.pod.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
