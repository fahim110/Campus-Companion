import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function POST(request, { params }) {
  const { user, error } = await requireRole(["STUDENT"], request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  try {
    const resource = await prisma.resource.findFirst({
      where: {
        id, isHidden: false, uploaderId: { not: user.id },
        NOT: [{ type: "BOOK_REFERENCE", fileUrl: { contains: "openlibrary.org" } }, { fileUrl: { startsWith: "https://example.com/files/" } }],
      },
      select: { id: true },
    });
    if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

    // Reopening or refreshing the same resource shortly afterward counts once.
    const recent = await prisma.resourceView.findFirst({
      where: { userId: user.id, resourceId: id, viewedAt: { gte: new Date(Date.now() - 30 * 60 * 1000) } },
      select: { id: true },
    });
    if (!recent) await prisma.resourceView.create({ data: { userId: user.id, resourceId: id } });
    return NextResponse.json({ recorded: !recent });
  } catch {
    return NextResponse.json({ error: "Could not record resource view." }, { status: 500 });
  }
}
