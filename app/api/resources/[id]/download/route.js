import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { readResourceFile } from "@/lib/resource-files";
import { getPrivateBlob, isPrivateBlobUrl } from "@/lib/blob-files";

// Stream a resource only after checking that the user may see it.
export async function GET(request, { params }) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  const { id: rawId } = await params;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const resource = await prisma.resource.findUnique({ where: { id } });
  const isSavedLibraryBook = resource?.type === "BOOK_REFERENCE" && resource.fileUrl.startsWith("https://openlibrary.org/");
  if (!resource || isSavedLibraryBook || (resource.isHidden && user.role !== "ADMIN" && resource.uploaderId !== user.id)) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  try {
    const storedBlob = isPrivateBlobUrl(resource.fileUrl) ? await getPrivateBlob(resource.fileUrl) : null;
    if (isPrivateBlobUrl(resource.fileUrl) && (!storedBlob || storedBlob.statusCode !== 200 || !storedBlob.stream)) {
      return NextResponse.json({ error: "The stored file could not be found." }, { status: 404 });
    }
    const file = storedBlob ? null : await readResourceFile(id);
    const isPreview = request.nextUrl.searchParams.get("preview") === "1";
    const extension = resource.fileName.includes(".") ? resource.fileName.split(".").pop().toLowerCase() : "";
    const previewTypes = {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      txt: "text/plain; charset=utf-8",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    };
    if (isPreview && !previewTypes[extension]) {
      return NextResponse.json({ error: "Preview is not available for this file type." }, { status: 415 });
    }
    const fallbackName = resource.fileName
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/[\\"\r\n]/g, "_");
    const encodedName = encodeURIComponent(resource.fileName).replace(/'/g, "%27");
    return new Response(storedBlob ? storedBlob.stream : new Uint8Array(file), {
      headers: {
        "Content-Type": isPreview ? previewTypes[extension] : resource.mimeType || "application/octet-stream",
        "Content-Disposition": `${isPreview ? "inline" : "attachment"}; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
        ...(storedBlob?.blob.size ? { "Content-Length": String(storedBlob.blob.size) } : file ? { "Content-Length": String(file.byteLength) } : {}),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "The stored file could not be found." }, { status: 404 });
  }
}
