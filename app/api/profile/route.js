
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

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

    return NextResponse.json(
      {
        success: true,
        profile,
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

    return NextResponse.json(
      {
        success: true,
        message: "Profile updated successfully.",
        profile: updatedProfile,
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
