import { NextRequest, NextResponse } from "next/server";
import { processInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const processes = await prisma.process.findMany({ orderBy: { code: "asc" } });
  return NextResponse.json(processes);
}

export async function POST(req: NextRequest) {
  try {
    const body = processInputSchema.parse(await req.json());
    const created = await prisma.process.create({
      data: {
        code: body.code.toUpperCase(),
        name: body.name,
        description: body.description ?? null,
        isActive: body.isActive,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid process payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = processInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Process id required" }, { status: 400 });
    }
    const updated = await prisma.process.update({
      where: { id: body.id },
      data: {
        code: body.code.toUpperCase(),
        name: body.name,
        description: body.description ?? null,
        isActive: body.isActive,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update process" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.process.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
