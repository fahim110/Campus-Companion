import { del, get, head } from "@vercel/blob";

export function isPrivateBlobUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.endsWith(".private.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

export async function inspectPrivateBlob(url, expectedPrefix) {
  if (!isPrivateBlobUrl(url)) throw new Error("The uploaded file address is not valid.");
  const blob = await head(url, { access: "private" });
  if (!blob.pathname.startsWith(expectedPrefix)) throw new Error("The uploaded file is not owned by this account.");
  return blob;
}

export async function getPrivateBlob(url) {
  if (!isPrivateBlobUrl(url)) return null;
  return get(url, { access: "private" });
}

export async function deletePrivateBlob(url) {
  if (isPrivateBlobUrl(url)) await del(url, { access: "private" });
}
