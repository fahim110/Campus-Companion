
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// POST: Submit an organizer profile for admin verification
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        {
          success: false,
          message: "Only students can submit organizer applications.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { organizationName, organizationType, website } = body;

    if (
      !organizationName ||
      typeof organizationName !== "string" ||
      !organizationName.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Organization name is required.",
        },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "CLUB",
      "DEPARTMENT",
      "OTHER",
    ];

    if (!allowedTypes.includes(organizationType)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid organization type.",
        },
        { status: 400 }
      );
    }

    if (
      website !== undefined &&
      website !== null &&
      website !== ""
    ) {
      if (typeof website !== "string" || website.length > 500) {
        return NextResponse.json(
          {
            success: false,
            message: "Website must be a valid URL of at most 500 characters.",
          },
          { status: 400 }
        );
      }

      try {
        const parsedUrl = new URL(website);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error("Invalid protocol");
        }
      } catch {
        return NextResponse.json(
          {
            success: false,
            message: "Please provide a valid HTTP or HTTPS website URL.",
          },
          { status: 400 }
        );
      }
    }

    const existingProfile = await prisma.organizerProfile.findUnique({
      where: { userId: user.id },
    });

    if (existingProfile) {
      return NextResponse.json(
        {
          success: false,
          message: "You have already submitted an organizer application.",
        },
        { status: 409 }
      );
    }

    const organizer = await prisma.organizerProfile.create({
      data: {
        userId: user.id,
        organizationName: organizationName.trim(),
        organizationType,
        website: website || null,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Organizer application submitted successfully. Awaiting admin verification.",
        organizer,
      },
      { status: 201 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Organizer application error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while submitting your application.",
      },
      { status: 500 }
    );
  }
}
