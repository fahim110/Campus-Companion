import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/auth";
import { removeResourceFile, saveResourceFile } from "@/lib/resource-files";
import { deletePrivateBlob, inspectPrivateBlob, isPrivateBlobUrl } from "@/lib/blob-files";
import { ALLOWED_FILE_EXTENSIONS, MAX_FILE_SIZE, RESOURCE_TYPES } from "@/lib/resource-constants";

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

const resourceRelations = {
  course: { select: { id: true, code: true, name: true } },
  uploader: { select: { id: true, name: true } },
};

// List resources and search by keyword, course, and resource type.
export async function GET(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const params = request.nextUrl.searchParams;
  const keyword = (params.get("q") ?? "").trim();
  const courseCode = (params.get("courseCode") ?? "").trim().toUpperCase();
  const type = params.get("type");
  const sort = params.get("sort") ?? "newest";
  const mineOnly = params.get("mine") === "true";
  const page = Math.max(Number.parseInt(params.get("page") ?? "1", 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(params.get("limit") ?? "10", 10) || 10, 1), 50);

  if (type && !RESOURCE_TYPES.includes(type)) {
    return NextResponse.json({ error: "Invalid resource type." }, { status: 400 });
  }
  if (!["newest", "oldest", "title"].includes(sort)) {
    return NextResponse.json({ error: "Sort must be newest, oldest, or title." }, { status: 400 });
  }

  const conditions = [];
  if (mineOnly) conditions.push({ uploaderId: user.id });
  // Open Library saves are personal library entries, not shared uploaded resources.
  // Match the domain anywhere in the URL to cover older saved rows that may
  // have a slightly different URL format (for example, a missing trailing slash).
  conditions.push({
    NOT: {
      AND: [
        { type: "BOOK_REFERENCE" },
        { fileUrl: { contains: "openlibrary.org" } },
      ],
    },
  });
  // Hide the old seeded demo row until the one-time cleanup seed is run.
  conditions.push({ NOT: { fileUrl: { startsWith: "https://example.com/files/" } } });
  if (user.role !== "ADMIN") {
    // Students can still find resources hidden by moderation if they uploaded them.
    conditions.push({ OR: [{ isHidden: false }, { uploaderId: user.id }] });
  }
  if (keyword) {
    conditions.push({
      OR: [
        { title: { contains: keyword } },
        { description: { contains: keyword } },
        { course: { is: { code: { contains: keyword } } } },
        { course: { is: { name: { contains: keyword } } } },
        { uploader: { is: { name: { contains: keyword } } } },
      ],
    });
  }
  if (courseCode) conditions.push({ course: { is: { code: courseCode } } });
  if (type) conditions.push({ type });

  const where = conditions.length ? { AND: conditions } : {};
  const orderBy =
    sort === "oldest" ? { createdAt: "asc" } : sort === "title" ? { title: "asc" } : { createdAt: "desc" };

  try {
    const [total, resources] = await Promise.all([
      prisma.resource.count({ where }),
      prisma.resource.findMany({
        where,
        include: resourceRelations,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      page,
      limit,
      total,
      resources: resources.map(resourceResponse),
    });
  } catch {
    return NextResponse.json({ error: "Could not load resources." }, { status: 500 });
  }
}

// Upload a resource. The uploader always comes from the signed-in session.
export async function POST(request) {
  const { user, error } = await requireRole(["STUDENT"], request);
  if (error) return error;

  if (request.headers.get("content-type")?.includes("application/json")) {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "The upload details are invalid." }, { status: 400 });
    }

    const blobUrl = typeof body?.blobUrl === "string" ? body.blobUrl : "";
    const fileName = typeof body?.fileName === "string" ? body.fileName.replace(/\\/g, "/").split("/").pop().replace(/[\r\n"]/g, "_") : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    const courseCode = typeof body?.courseCode === "string" ? body.courseCode.trim().toUpperCase() : "";
    const type = typeof body?.type === "string" ? body.type : "OTHER";

    if (!blobUrl || !fileName) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
    if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
    if (title.length > 200) return NextResponse.json({ error: "Title must be 200 characters or fewer." }, { status: 400 });
    if (description.length > 5000) return NextResponse.json({ error: "Description must be 5000 characters or fewer." }, { status: 400 });
    if (!RESOURCE_TYPES.includes(type)) return NextResponse.json({ error: "Choose a valid resource type." }, { status: 400 });

    const extension = fileName.includes(".") ? `.${fileName.split(".").pop().toLowerCase()}` : "";
    if (!ALLOWED_FILE_EXTENSIONS.has(extension)) return NextResponse.json({ error: "This file type is not supported." }, { status: 400 });
    if (courseCode.length > 100) return NextResponse.json({ error: "Course must be 100 characters or fewer." }, { status: 400 });

    try {
      const blob = await inspectPrivateBlob(blobUrl, `resources/${user.id}/`);
      if (blob.size > MAX_FILE_SIZE) {
        await deletePrivateBlob(blobUrl).catch(() => {});
        return NextResponse.json({ error: "Files must be 10 MB or smaller." }, { status: 400 });
      }

      let courseId = null;
      if (courseCode) {
        const course = await prisma.course.upsert({
          where: { code: courseCode },
          update: {},
          create: { code: courseCode, name: courseCode },
          select: { id: true },
        });
        courseId = course.id;
      }

      const resource = await prisma.resource.create({
        data: {
          uploaderId: user.id,
          courseId,
          title,
          description: description || null,
          type,
          fileUrl: blobUrl,
          fileName,
          fileSize: blob.size,
          mimeType: blob.contentType || null,
        },
        include: resourceRelations,
      });
      return NextResponse.json({ resource: resourceResponse(resource) }, { status: 201 });
    } catch (uploadError) {
      await deletePrivateBlob(blobUrl).catch(() => {});
      console.error("Resource Blob save error:", uploadError);
      return NextResponse.json({ error: "The resource could not be saved. Please try uploading it again." }, { status: 500 });
    }
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Send the upload as multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  const title = String(form.get("title") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const courseCode = String(form.get("courseCode") ?? "").trim().toUpperCase();
  const type = String(form.get("type") ?? "OTHER");

  if (typeof File === "undefined" || !(file instanceof File) || !file.name || file.size === 0) {
    return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  }
  if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
  if (title.length > 200) return NextResponse.json({ error: "Title must be 200 characters or fewer." }, { status: 400 });
  if (description.length > 5000) {
    return NextResponse.json({ error: "Description must be 5000 characters or fewer." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Files must be 10 MB or smaller." }, { status: 400 });
  }
  if (!RESOURCE_TYPES.includes(type)) {
    return NextResponse.json({ error: "Choose a valid resource type." }, { status: 400 });
  }

  const extension = file.name.includes(".") ? `.${file.name.split(".").pop().toLowerCase()}` : "";
  if (!ALLOWED_FILE_EXTENSIONS.has(extension)) {
    return NextResponse.json({ error: "This file type is not supported." }, { status: 400 });
  }

  let courseId = null;
  if (courseCode) {
    if (courseCode.length > 100) return NextResponse.json({ error: "Course must be 100 characters or fewer." }, { status: 400 });
    const course = await prisma.course.upsert({
      where: { code: courseCode },
      update: {},
      create: { code: courseCode, name: courseCode },
      select: { id: true },
    });
    courseId = course.id;
  }

  const fileName = file.name.replace(/\\/g, "/").split("/").pop().replace(/[\r\n"]/g, "_");
  let resource;

  try {
    // Create first to get the database ID used as the private file's name.
    resource = await prisma.resource.create({
      data: {
        uploaderId: user.id,
        courseId,
        title,
        description: description || null,
        type,
        fileUrl: "pending",
        fileName,
        fileSize: file.size,
        mimeType: file.type || null,
      },
      include: resourceRelations,
    });

    await saveResourceFile(resource.id, file);
    resource = await prisma.resource.update({
      where: { id: resource.id },
      data: { fileUrl: `/api/resources/${resource.id}/download` },
      include: resourceRelations,
    });

    return NextResponse.json({ resource: resourceResponse(resource) }, { status: 201 });
  } catch {
    if (resource) {
      await removeResourceFile(resource.id);
      await prisma.resource.delete({ where: { id: resource.id } }).catch(() => {});
    }
    return NextResponse.json({ error: "The resource could not be uploaded." }, { status: 500 });
  }
}
