import { NextRequest, NextResponse } from "next/server";
import { brandInputSchema } from "@/lib/api-schemas";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const brands = await prisma.brand.findMany({ orderBy: { code: "asc" } });
  return NextResponse.json(brands);
}

export async function POST(req: NextRequest) {
  try {
    const body = brandInputSchema.parse(await req.json());
    const created = await prisma.brand.create({
      data: {
        code: body.code.toUpperCase(),
        name: body.name,
        podId: body.podId,
        isActive: body.isActive,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid brand payload" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = brandInputSchema.parse(await req.json());
    if (!body.id) {
      return NextResponse.json({ error: "Brand id required" }, { status: 400 });
    }
    const updated = await prisma.brand.update({
      where: { id: body.id },
      data: {
        code: body.code.toUpperCase(),
        name: body.name,
        podId: body.podId,
        isActive: body.isActive,
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update brand" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }
  await prisma.brand.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
