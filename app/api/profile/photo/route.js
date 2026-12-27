import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPrivateBlob } from "@/lib/blob-files";

export async function GET(request) {
  const userId = Number(new URL(request.url).searchParams.get("userId"));
  if (!Number.isInteger(userId) || userId < 1) return new Response("Not found", { status: 404 });
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, avatarUrl: true } });
  // Legacy avatar URLs did not include a userId; derive the stored image from
  // the validated user record instead of rejecting those existing uploads.
  if (!user?.avatarUrl?.startsWith("/api/profile/photo")) return new Response("Not found", { status: 404 });
  const storedUrl = new URL(user.avatarUrl, request.url).searchParams.get("blob");
  if (storedUrl) {
    try {
      const blob = await getPrivateBlob(storedUrl);
      if (blob?.statusCode === 200 && blob.stream) {
        return new Response(blob.stream, {
          headers: {
            "Content-Type": blob.blob.contentType || "application/octet-stream",
            "Cache-Control": "private, max-age=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    } catch (error) {
      console.error("Profile photo Blob read error:", error);
    }
    return new Response("Not found", { status: 404 });
  }
  const directory = path.join(process.cwd(), "uploads", "profiles");
  for (const [extension, type] of [["jpg", "image/jpeg"], ["png", "image/png"], ["webp", "image/webp"], ["gif", "image/gif"]]) {
    try {
      const image = await readFile(path.join(directory, `user-${user.id}.${extension}`));
      return new Response(image, { headers: { "Content-Type": type, "Cache-Control": "public, max-age=3600" } });
    } catch {}
  }
  return new Response("Not found", { status: 404 });
}
