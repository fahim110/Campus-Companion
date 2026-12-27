
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET: Retrieve organizer profile
export async function GET(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    if (user.role !== "ORGANIZER") {
      return NextResponse.json(
        { success: false, message: "Organizer access required." },
        { status: 403 }
      );
    }

    const organizerProfile = await prisma.organizerProfile.findUnique({
      where: {
        userId: user.id,
      },
      select: {
        organizationName: true,
        organizationType: true,
        website: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (!organizerProfile) {
      return NextResponse.json(
        { success: false, message: "Organizer profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      organizer: {
        name: user.name,
        email: user.email,
        accountCreatedAt: user.createdAt,
        ...organizerProfile,
      },
    });
  } catch (error) {
    console.error("Organizer profile error:", error);

    return NextResponse.json(
      { success: false, message: "Could not load organizer information." },
      { status: 500 }
    );
  }
}

// PATCH: Update organizer personal and organization information
export async function PATCH(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      );
    }

    if (user.role !== "ORGANIZER") {
      return NextResponse.json(
        { success: false, message: "Organizer access required." },
        { status: 403 }
      );
    }

    const {
      name,
      email,
      organizationName,
      organizationType,
      website,
    } = await request.json();

    // Validate required fields
    if (
      !name?.trim() ||
      !email?.trim() ||
      !organizationName?.trim() ||
      !organizationType
    ) {
      return NextResponse.json(
        { success: false, message: "Please fill in all required fields." },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Validate organization type
    const validTypes = [
      "DEPARTMENT",
      "CLUB",
      "FACULTY",
      "UNIVERSITY_ORGANIZATION",
      "COMPANY",
      "NGO",
      "OTHER_INSTITUTION",
    ];

    if (!validTypes.includes(organizationType)) {
      return NextResponse.json(
        { success: false, message: "Invalid organization type." },
        { status: 400 }
      );
    }

    // Check if email is already used by another account
    const existingUser = await prisma.user.findUnique({
      where: {
        email: email.trim(),
      },
    });

    if (existingUser && existingUser.id !== user.id) {
      return NextResponse.json(
        { success: false, message: "This email is already in use." },
        { status: 409 }
      );
    }

    // Update both records together
    const updatedOrganizer = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: {
          id: user.id,
        },
        data: {
          name: name.trim(),
          email: email.trim(),
        },
      });

      const updatedProfile = await tx.organizerProfile.update({
        where: {
          userId: user.id,
        },
        data: {
          organizationName: organizationName.trim(),
          organizationType,
          website: website?.trim() || null,
        },
        select: {
          organizationName: true,
          organizationType: true,
          website: true,
          isVerified: true,
          createdAt: true,
        },
      });

      return {
        name: updatedUser.name,
        email: updatedUser.email,
        ...updatedProfile,
      };
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      organizer: updatedOrganizer,
    });
  } catch (error) {
    console.error("Organizer profile update error:", error);

    return NextResponse.json(
      { success: false, message: "Could not update organizer information." },
      { status: 500 }
    );
  }
}
