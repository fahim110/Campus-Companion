import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { deletePrivateBlob, isPrivateBlobUrl } from "@/lib/blob-files";

// Keep uploaded files outside /public so the API can check permissions first.
const uploadDirectory = path.join(process.cwd(), "uploads", "resources");

function getStoredFilePath(resourceId) {
  return path.join(uploadDirectory, `resource-${resourceId}`);
}

export async function saveResourceFile(resourceId, file) {
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(
    getStoredFilePath(resourceId),
    Buffer.from(await file.arrayBuffer()),
    { flag: "wx" }
  );
}

export async function readResourceFile(resourceId) {
  return readFile(getStoredFilePath(resourceId));
}

export async function removeResourceFile(resourceId, fileUrl) {
  if (isPrivateBlobUrl(fileUrl)) {
    await deletePrivateBlob(fileUrl).catch(() => {});
    return;
  }
  await unlink(getStoredFilePath(resourceId)).catch(() => {});
}
