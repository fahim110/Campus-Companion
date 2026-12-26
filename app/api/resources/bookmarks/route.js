import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isPrivateBlobUrl } from "@/lib/blob-files";

export async function GET(request) {
  const { user, error } = await requireAuth(request);
  if (error) return error;

  try {
    const bookmarks = await prisma.resourceBookmark.findMany({
      where: {
        userId: user.id,
        resource: {
          is: {
            NOT: {
              OR: [
                { fileUrl: { startsWith: "https://example.com/files/" } },
                { AND: [{ type: "BOOK_REFERENCE" }, { fileUrl: { contains: "openlibrary.org" } }] },
              ],
            },
            ...(user.role === "ADMIN" ? {} : { OR: [{ isHidden: false }, { uploaderId: user.id }] }),
          },
        },
      },
      include: {
        resource: {
          include: {
            course: { select: { id: true, code: true, name: true } },
            uploader: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      resources: bookmarks.map(({ resource }) => ({
        id: resource.id,
        title: resource.title,
        description: resource.description,
        type: resource.type,
        fileUrl: isPrivateBlobUrl(resource.fileUrl) ? `/api/resources/${resource.id}/download` : resource.fileUrl,
        fileName: resource.fileName,
        fileSize: resource.fileSize,
        mimeType: resource.mimeType,
        course: resource.course,
        uploader: resource.uploader,
        createdAt: resource.createdAt,
        updatedAt: resource.updatedAt,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Could not load saved resources." }, { status: 500 });
  }
}
