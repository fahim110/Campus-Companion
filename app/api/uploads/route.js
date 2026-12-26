import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { ALLOWED_FILE_EXTENSIONS, MAX_FILE_SIZE } from "@/lib/resource-constants";

const resourceContentTypes = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "image/png",
  "image/jpeg",
];

const profileContentTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request) {
  try {
    const body = await request.json();
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        const { user, error } = await requireAuth(request);
        if (error || !user) throw new Error("Please sign in before uploading.");

        let details;
        try {
          details = JSON.parse(clientPayload || "{}");
        } catch {
          throw new Error("Invalid upload details.");
        }

        if (details.userId !== user.id) throw new Error("You are not allowed to upload this file.");
        const purpose = details.purpose;
        const isProfilePhoto = purpose === "profile";
        if (!isProfilePhoto && purpose !== "resource") throw new Error("Choose a valid upload type.");

        const expectedPrefix = `${isProfilePhoto ? "profiles" : "resources"}/${user.id}/`;
        if (!pathname.startsWith(expectedPrefix)) throw new Error("Invalid upload location.");

        const fileName = pathname.slice(expectedPrefix.length).split("/").pop() || "";
        const extension = fileName.includes(".") ? `.${fileName.split(".").pop().toLowerCase()}` : "";
        if (isProfilePhoto) {
          const profileExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
          if (!profileExtensions.has(extension)) throw new Error("Choose a JPG, PNG, WEBP, or GIF image.");
        } else if (!ALLOWED_FILE_EXTENSIONS.has(extension)) {
          throw new Error("This file type is not supported.");
        }

        const allowedContentTypes = isProfilePhoto ? profileContentTypes : resourceContentTypes;
        const maximumSizeInBytes = isProfilePhoto ? 5 * 1024 * 1024 : MAX_FILE_SIZE;
        const validUntil = Date.now() + 60 * 60 * 1000;
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes,
          maximumSizeInBytes,
          validUntil,
        });

        return {
          token,
          urlOptions: {
            allowedContentTypes,
            maximumSizeInBytes,
            addRandomSuffix: true,
            allowOverwrite: false,
            validUntil: Date.now() + 10 * 60 * 1000,
          },
        };
      },
    });

    return NextResponse.json(result);
  } catch (uploadError) {
    console.error("Blob upload authorization error:", uploadError);
    return NextResponse.json(
      { error: uploadError.message || "Could not prepare the file upload." },
      { status: 400 }
    );
  }
}
