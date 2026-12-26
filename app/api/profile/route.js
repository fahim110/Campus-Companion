
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { deletePrivateBlob, inspectPrivateBlob } from "@/lib/blob-files";

// Keep the filesystem path for local development; production uses private Blob uploads.
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    if (request.headers.get("content-type")?.includes("application/json")) {
      const body = await request.json();
      const blobUrl = typeof body.blobUrl === "string" ? body.blobUrl : "";
      if (!blobUrl) return NextResponse.json({ success: false, message: "Choose an image to upload." }, { status: 400 });

      const blob = await inspectPrivateBlob(blobUrl, `profiles/${user.id}/`);
      if (blob.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(blob.contentType)) {
        await deletePrivateBlob(blobUrl).catch(() => {});
        return NextResponse.json({ success: false, message: "Use a JPG, PNG, WEBP, or GIF image up to 5 MB." }, { status: 400 });
      }

      const oldAvatarUrl = user.avatarUrl;
      const avatarUrl = `/api/profile/photo?userId=${user.id}&blob=${encodeURIComponent(blobUrl)}&v=${Date.now()}`;
      const profile = await prisma.user.update({ where: { id: user.id }, data: { avatarUrl }, select: { id: true, avatarUrl: true } });
      if (oldAvatarUrl?.startsWith("/api/profile/photo")) {
        try {
          const oldBlobUrl = new URL(oldAvatarUrl, request.url).searchParams.get("blob");
          if (oldBlobUrl && oldBlobUrl !== blobUrl) await deletePrivateBlob(oldBlobUrl);
        } catch {}
      }
      return NextResponse.json({ success: true, avatarUrl: profile.avatarUrl });
    }

    const form = await request.formData();
    const file = form.get("image");
    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ success: false, message: "Choose an image to upload." }, { status: 400 });
    }
    if (!file.type?.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, message: "Use an image file up to 5 MB." }, { status: 400 });
    }
    const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
    const extension = extensions[file.type];
    if (!extension) return NextResponse.json({ success: false, message: "Use JPG, PNG, WEBP, or GIF." }, { status: 400 });
    const filename = `user-${user.id}.${extension}`;
    const directory = path.join(process.cwd(), "uploads", "profiles");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()));
    const avatarUrl = `/api/profile/photo?userId=${user.id}&v=${Date.now()}`;
    const profile = await prisma.user.update({ where: { id: user.id }, data: { avatarUrl }, select: { id: true, avatarUrl: true } });
    return NextResponse.json({ success: true, avatarUrl: profile.avatarUrl });
  } catch (uploadError) {
    console.error("Profile photo upload error:", uploadError);
    return NextResponse.json({ success: false, message: "Unable to upload photo." }, { status: 500 });
  }
}

// GET: Retrieve the authenticated user's profile
export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) return error;

    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        studentId: true,
        department: true,
        bio: true,
        interests: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!profile) {
      return NextResponse.json(
        { success: false, message: "User profile not found." },
        { status: 404 }
      );
    }

    const profileWithPhotoUrl = {
      ...profile,
      avatarUrl: profile.avatarUrl?.startsWith("/api/profile/photo")
        ? `/api/profile/photo?userId=${profile.id}&v=${encodeURIComponent(profile.avatarUrl.split("v=")[1] || "")}`
        : profile.avatarUrl,
    };

    return NextResponse.json(
      {
        success: true,
        profile: profileWithPhotoUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get profile error:", error);

    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 }
    );
  }
}

// PATCH: Update the authenticated user's profile
export async function PATCH(request) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) return error;

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request body." },
        { status: 400 }
      );
    }

    const allowedFields = [
      "name",
      "studentId",
      "department",
      "bio",
      "interests",
      "avatarUrl",
    ];

    const submittedFields = Object.keys(body);

    if (
      submittedFields.length === 0 ||
      submittedFields.some((field) => !allowedFields.includes(field))
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or unsupported profile fields.",
        },
        { status: 400 }
      );
    }

    const data = {};

    // Validate name
    if (Object.hasOwn(body, "name")) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.trim().length > 100
      ) {
        return NextResponse.json(
          { success: false, message: "Name must be between 1 and 100 characters." },
          { status: 400 }
        );
      }

      data.name = body.name.trim();
    }

    // Validate student ID. This field is optional, but unique when supplied.
    if (Object.hasOwn(body, "studentId")) {
      if (
        body.studentId !== null &&
        (typeof body.studentId !== "string" || body.studentId.trim().length > 50)
      ) {
        return NextResponse.json(
          { success: false, message: "Student ID must not exceed 50 characters." },
          { status: 400 }
        );
      }

      data.studentId = body.studentId?.trim() || null;
    }

    // Validate department
    if (Object.hasOwn(body, "department")) {
      if (
        body.department !== null &&
        (typeof body.department !== "string" ||
          body.department.trim().length > 100)
      ) {
        return NextResponse.json(
          { success: false, message: "Department must not exceed 100 characters." },
          { status: 400 }
        );
      }

      data.department = body.department?.trim() || null;
    }

    // Validate bio
    if (Object.hasOwn(body, "bio")) {
      if (
        body.bio !== null &&
        (typeof body.bio !== "string" || body.bio.length > 10000)
      ) {
        return NextResponse.json(
          { success: false, message: "Bio must not exceed 10000 characters." },
          { status: 400 }
        );
      }

      data.bio = body.bio?.trim() || null;
    }

    // Validate interests
    if (Object.hasOwn(body, "interests")) {
      if (
        body.interests !== null &&
        (typeof body.interests !== "string" || body.interests.length > 10000)
      ) {
        return NextResponse.json(
          { success: false, message: "Interests must not exceed 10000 characters." },
          { status: 400 }
        );
      }

      data.interests = body.interests?.trim() || null;
    }

    // Validate avatar URL
    if (Object.hasOwn(body, "avatarUrl")) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        data.avatarUrl = null;
      } else {
        if (typeof body.avatarUrl !== "string" || body.avatarUrl.length > 500) {
          return NextResponse.json(
            { success: false, message: "Invalid avatar URL." },
            { status: 400 }
          );
        }

        try {
          const url = new URL(body.avatarUrl);

          if (!["http:", "https:"].includes(url.protocol)) {
            throw new Error("Unsupported URL protocol");
          }

          data.avatarUrl = url.toString();
        } catch {
          return NextResponse.json(
            { success: false, message: "Please provide a valid HTTP or HTTPS avatar URL." },
            { status: 400 }
          );
        }
      }
    }

    const updatedProfile = await prisma.user.update({
      where: { id: user.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        studentId: true,
        department: true,
        bio: true,
        interests: true,
        avatarUrl: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const profileWithPhotoUrl = {
      ...updatedProfile,
      avatarUrl: updatedProfile.avatarUrl?.startsWith("/api/profile/photo")
        ? `/api/profile/photo?userId=${updatedProfile.id}&v=${encodeURIComponent(updatedProfile.avatarUrl.split("v=")[1] || "")}`
        : updatedProfile.avatarUrl,
    };

    return NextResponse.json(
      {
        success: true,
        message: "Profile updated successfully.",
        profile: profileWithPhotoUrl,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Update profile error:", error);

    return NextResponse.json(
      { success: false, message: "Something went wrong." },
      { status: 500 }
    );
  }
}
