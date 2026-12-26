import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { removeResourceFile } from "@/lib/resource-files";
import { RESOURCE_TYPES } from "@/lib/resource-constants";
import { isPrivateBlobUrl } from "@/lib/blob-files";

const resourceRelations = {
  course: { select: { id: true, code: true, name: true } },
  uploader: { select: { id: true, name: true } },
};

function resourceResponse(resource) {
  return {
    id: resource.id,
    title: resource.title,
    description: resource.description,
    type: resource.type,
    fileUrl: isPrivateBlobUrl(resource.fileUrl) ? `/api/resources/${resource.id}/download` : resource.fileUrl,
    fileName: resource.fileName,
    fileSize: resource.fileSize,
    mimeType: resource.mimeType,
    course: resource.course
      ? { id: resource.course.id, code: resource.course.code, name: resource.course.name }
      : null,
    uploader: { id: resource.uploader.id, name: resource.uploader.name },
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  };
}

async function findVisibleResource(id, user) {
  if (!Number.isInteger(id) || id < 1) return null;
  const resource = await prisma.resource.findUnique({ where: { id }, include: resourceRelations });
  if (!resource) return null;
  // Personal Open Library saves are served only by /api/books/saved.
  if (resource.type === "BOOK_REFERENCE" && resource.fileUrl.startsWith("https://openlibrary.org/")) return null;
  if (resource.isHidden && user.role !== "ADMIN" && resource.uploaderId !== user.id) return null;
  return resource;
}

// Return one resource's details.
export async function GET(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const resource = await findVisibleResource(Number(rawId), user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  return NextResponse.json({ resource: resourceResponse(resource) });
}

// Edit resource details. Only the uploader or an administrator can edit.
export async function PUT(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  const resource = await findVisibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  if (resource.uploaderId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "You can only edit resources you uploaded." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Send a JSON object with the fields to update." }, { status: 400 });
  }

  const data = {};
  if (Object.hasOwn(body, "title")) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 200) {
      return NextResponse.json({ error: "Title must contain 1 to 200 characters." }, { status: 400 });
    }
    data.title = body.title.trim();
  }
  if (Object.hasOwn(body, "description")) {
    if (body.description !== null && typeof body.description !== "string") {
      return NextResponse.json({ error: "Description must be text or null." }, { status: 400 });
    }
    if (typeof body.description === "string" && body.description.length > 5000) {
      return NextResponse.json({ error: "Description must be 5000 characters or fewer." }, { status: 400 });
    }
    data.description = typeof body.description === "string" ? body.description.trim() || null : null;
  }
  if (Object.hasOwn(body, "type")) {
    if (!RESOURCE_TYPES.includes(body.type)) {
      return NextResponse.json({ error: "Choose a valid resource type." }, { status: 400 });
    }
    data.type = body.type;
  }
  if (Object.hasOwn(body, "courseCode")) {
    if (body.courseCode === null || body.courseCode === "") {
      data.courseId = null;
    } else if (typeof body.courseCode === "string") {
      const code = body.courseCode.trim().toUpperCase();
      if (code.length > 100) return NextResponse.json({ error: "Course must be 100 characters or fewer." }, { status: 400 });
      const course = await prisma.course.upsert({
        where: { code },
        update: {},
        create: { code, name: code },
        select: { id: true },
      });
      data.courseId = course.id;
    } else {
      return NextResponse.json({ error: "Course code must be text or null." }, { status: 400 });
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Provide at least one editable field." }, { status: 400 });
  }

  try {
    const updated = await prisma.resource.update({ where: { id }, data, include: resourceRelations });
    return NextResponse.json({ resource: resourceResponse(updated) });
  } catch {
    return NextResponse.json({ error: "The resource could not be updated." }, { status: 500 });
  }
}

// Delete the database record and its private file.
export async function DELETE(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  const resource = await findVisibleResource(id, user);
  if (!resource) return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  if (resource.uploaderId !== user.id && user.role !== "ADMIN") {
    return NextResponse.json({ error: "You can only delete resources you uploaded." }, { status: 403 });
  }

  try {
    await prisma.resource.delete({ where: { id } });
    await removeResourceFile(id, resource.fileUrl);
    return NextResponse.json({ message: "Resource deleted." });
  } catch {
    return NextResponse.json({ error: "The resource could not be deleted." }, { status: 500 });
  }
}
