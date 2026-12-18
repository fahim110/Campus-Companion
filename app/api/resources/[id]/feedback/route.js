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

async function getResourceId(params) {
  const { id: rawId } = await params;
  return Number(rawId);
}

export async function GET(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const id = await getResourceId(params);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  try {
    const [aggregate, feedback, myFeedback] = await Promise.all([
      prisma.resourceFeedback.aggregate({ where: { resourceId: id }, _avg: { rating: true }, _count: { _all: true } }),
      prisma.resourceFeedback.findMany({
        where: { resourceId: id },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: { select: { id: true, name: true } },
        },
      }),
      prisma.resourceFeedback.findUnique({
        where: { userId_resourceId: { userId: user.id, resourceId: id } },
        select: { id: true, rating: true, comment: true, createdAt: true },
      }),
    ]);

    return NextResponse.json({
      averageRating: aggregate._avg.rating ?? null,
      feedbackCount: aggregate._count._all,
      feedback,
      myFeedback,
    });
  } catch {
    return NextResponse.json({ error: "Could not load resource feedback." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const id = await getResourceId(params);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  if (resource.uploaderId === user.id) {
    return NextResponse.json({ error: "You cannot leave feedback on your own upload." }, { status: 403 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please provide a rating and optional comment." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Please provide a rating and optional comment." }, { status: 400 });
  }

  const rating = Number(body.rating);
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Choose a rating from 1 to 5 stars." }, { status: 400 });
  }
  if (comment.length > 2000) {
    return NextResponse.json({ error: "Comments must be 2,000 characters or fewer." }, { status: 400 });
  }

  try {
    const savedFeedback = await prisma.resourceFeedback.upsert({
      where: { userId_resourceId: { userId: user.id, resourceId: id } },
      update: { rating, comment: comment || null },
      create: { userId: user.id, resourceId: id, rating, comment: comment || null },
      select: { id: true, rating: true, comment: true, createdAt: true },
    });
    return NextResponse.json({ feedback: savedFeedback });
  } catch {
    return NextResponse.json({ error: "Could not save your feedback." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const id = await getResourceId(params);
  const resource = await getAccessibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });

  try {
    await prisma.resourceFeedback.deleteMany({ where: { userId: user.id, resourceId: id } });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Could not remove your feedback." }, { status: 500 });
  }
}
