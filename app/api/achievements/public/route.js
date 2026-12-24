
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET: View public achievements from active student accounts
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");

    const where = {
      visibility: "PUBLIC",
      user: {
        isActive: true,
        role: "STUDENT",
      },
    };

    if (
      ["ACADEMIC", "EXTRACURRICULAR", "PROFESSIONAL"].includes(category)
    ) {
      where.category = category;
    }

    const achievements = await prisma.achievement.findMany({
      where,
      select: {
        id: true,
        title: true,
        category: true,
        description: true,
        achievedOn: true,
        evidenceUrl: true,
        createdAt: true,
        user: {
          select: {
            name: true,
            department: true,
            avatarUrl: true,
          },
        },
      },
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
    console.error("Get Public Achievements Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch public achievements.",
      },
      { status: 500 }
    );
  }
}
