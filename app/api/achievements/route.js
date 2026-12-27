
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// GET: Get all achievements of the logged-in user
export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const visibility = searchParams.get("visibility");

    const where = {
      userId: user.id,
    };

    if (
      ["ACADEMIC", "EXTRACURRICULAR", "PROFESSIONAL"].includes(category)
    ) {
      where.category = category;
    }

    if (["PUBLIC", "PRIVATE"].includes(visibility)) {
      where.visibility = visibility;
    }

    const achievements = await prisma.achievement.findMany({
      where,
      orderBy: {
        achievedOn: "desc",
      },
    });

    return NextResponse.json({
      success: true,
      count: achievements.length,
      data: achievements,
    });
  } catch (error) {
    console.error("Get Achievements Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch achievements." },
      { status: 500 }
    );
  }
}

// POST: Create a new achievement
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();

    const {
      title,
      category,
      visibility = "PRIVATE",
      description,
      achievedOn,
      evidenceUrl,
    } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, message: "Achievement title is required." },
        { status: 400 }
      );
    }

    if (
      !["ACADEMIC", "EXTRACURRICULAR", "PROFESSIONAL"].includes(category)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid achievement category." },
        { status: 400 }
      );
    }

    if (!["PUBLIC", "PRIVATE"].includes(visibility)) {
      return NextResponse.json(
        { success: false, message: "Invalid achievement visibility." },
        { status: 400 }
      );
    }

    if (!achievedOn || isNaN(Date.parse(achievedOn))) {
      return NextResponse.json(
        { success: false, message: "A valid achievement date is required." },
        { status: 400 }
      );
    }

    let parsedEvidenceUrl = null;

    if (
      evidenceUrl !== undefined &&
      evidenceUrl !== null &&
      evidenceUrl !== ""
    ) {
      if (typeof evidenceUrl !== "string" || evidenceUrl.length > 500) {
        return NextResponse.json(
          { success: false, message: "Invalid evidence URL." },
          { status: 400 }
        );
      }

      try {
        const parsedUrl = new URL(evidenceUrl);

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error("Invalid protocol");
        }

        parsedEvidenceUrl = evidenceUrl;
      } catch {
        return NextResponse.json(
          {
            success: false,
            message:
              "Please provide a valid HTTP or HTTPS evidence URL.",
          },
          { status: 400 }
        );
      }
    }

    const achievement = await prisma.achievement.create({
      data: {
        userId: user.id,
        title: title.trim(),
        category,
        visibility,
        description:
          typeof description === "string"
            ? description.trim() || null
            : null,
        achievedOn: new Date(achievedOn),
        evidenceUrl: parsedEvidenceUrl,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Achievement created successfully.",
        data: achievement,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create Achievement Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create achievement." },
      { status: 500 }
    );
  }
}

