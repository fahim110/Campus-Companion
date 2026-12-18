
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export async function POST(request) {
  try {
    const body = await request.json();

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const organizationName = body.organizationName?.trim();
    const organizationType = body.organizationType;
    const website = body.website?.trim() || null;

    if (
      !name ||
      !email ||
      !password ||
      !organizationName ||
      !organizationType
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please complete all required fields.",
        },
        { status: 400 }
      );
    }

    if (name.length > 100 || organizationName.length > 191) {
      return NextResponse.json(
        {
          success: false,
          message: "Name or organization name is too long.",
        },
        { status: 400 }
      );
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 191
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a valid email address.",
        },
        { status: 400 }
      );
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must be between 8 and 72 characters.",
        },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "DEPARTMENT",
      "CLUB",
      "FACULTY",
      "UNIVERSITY_ORGANIZATION",
      "COMPANY",
      "NGO",
      "OTHER_INSTITUTION",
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

    if (website) {
      if (website.length > 500) {
        return NextResponse.json(
          {
            success: false,
            message: "Website URL must not exceed 500 characters.",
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

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "STUDENT",
        isActive: false,

        organizerProfile: {
          create: {
            organizationName,
            organizationType,
            website,
            isVerified: false,
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizerProfile: {
          select: {
            id: true,
            organizationName: true,
            organizationType: true,
            website: true,
            isVerified: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message:
          "Organizer registration submitted successfully. Your account is awaiting admin approval.",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          message: "An account with this email already exists.",
        },
        { status: 409 }
      );
    }

    console.error("Organizer registration error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong during organizer registration.",
      },
      { status: 500 }
    );
  }
}
