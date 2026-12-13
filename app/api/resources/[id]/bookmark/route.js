import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

async function getAccessibleResource(id, user) {
  if (!Number.isInteger(id) || id < 1) return null;

  const resource = await prisma.resource.findUnique({
    where: { id },
    select: { id: true, uploaderId: true, isHidden: true, type: true, fileUrl: true },
  });
  if (!resource) return null;
  if (resource.type === "BOOK_REFERENCE" && resource.fileUrl.includes("openlibrary.org")) return null;
  if (resource.isHidden && user.role !== "ADMIN" && resource.uploaderId !== user.id) return null;
  return resource;
}

export async function GET(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  const bookmark = await prisma.resourceBookmark.findUnique({
    where: { userId_resourceId: { userId: user.id, resourceId: id } },
    select: { id: true },
  });
  return NextResponse.json({ bookmarked: Boolean(bookmark) });
}

export async function POST(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  try {
    await prisma.resourceBookmark.upsert({
      where: { userId_resourceId: { userId: user.id, resourceId: id } },
      update: {},
      create: { userId: user.id, resourceId: id },
    });
    return NextResponse.json({ bookmarked: true });
  } catch {
    return NextResponse.json({ error: "Could not save this resource for later." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  try {
    await prisma.resourceBookmark.deleteMany({ where: { userId: user.id, resourceId: id } });
    return NextResponse.json({ bookmarked: false });
  } catch {
    return NextResponse.json({ error: "Could not remove this saved resource." }, { status: 500 });
  }
}
