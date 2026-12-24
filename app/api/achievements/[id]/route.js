
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// PATCH: Update an achievement
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const achievementId = Number(id);

    if (!Number.isInteger(achievementId) || achievementId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid achievement ID." },
        { status: 400 }
      );
    }

    const existingAchievement = await prisma.achievement.findFirst({
      where: {
        id: achievementId,
        userId: user.id,
      },
    });

    if (!existingAchievement) {
      return NextResponse.json(
        { success: false, message: "Achievement not found." },
        { status: 404 }
      );
    }

    const body = await request.json();

    const {
      title,
      category,
      visibility,
      description,
      achievedOn,
      evidenceUrl,
    } = body;

    const updateData = {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return NextResponse.json(
          { success: false, message: "Achievement title cannot be empty." },
          { status: 400 }
        );
      }

      updateData.title = title.trim();
    }

    if (category !== undefined) {
      if (
        !["ACADEMIC", "EXTRACURRICULAR", "PROFESSIONAL"].includes(category)
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid achievement category." },
          { status: 400 }
        );
      }

      updateData.category = category;
    }

    if (visibility !== undefined) {
      if (!["PUBLIC", "PRIVATE"].includes(visibility)) {
        return NextResponse.json(
          { success: false, message: "Invalid achievement visibility." },
          { status: 400 }
        );
      }

      updateData.visibility = visibility;
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        return NextResponse.json(
          { success: false, message: "Invalid description." },
          { status: 400 }
        );
      }

      updateData.description =
        typeof description === "string" ? description.trim() || null : null;
    }

    if (achievedOn !== undefined) {
      if (!achievedOn || isNaN(Date.parse(achievedOn))) {
        return NextResponse.json(
          { success: false, message: "Invalid achievement date." },
          { status: 400 }
        );
      }

      updateData.achievedOn = new Date(achievedOn);
    }

    if (evidenceUrl !== undefined) {
      if (evidenceUrl === null || evidenceUrl === "") {
        updateData.evidenceUrl = null;
      } else {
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

          updateData.evidenceUrl = evidenceUrl;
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
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, message: "No valid fields provided for update." },
        { status: 400 }
      );
    }

    const achievement = await prisma.achievement.update({
      where: { id: achievementId },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: "Achievement updated successfully.",
      data: achievement,
    });
  } catch (error) {
    console.error("Update Achievement Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update achievement." },
      { status: 500 }
    );
  }
}

// DELETE: Delete an achievement
export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const achievementId = Number(id);

    if (!Number.isInteger(achievementId) || achievementId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid achievement ID." },
        { status: 400 }
      );
    }

    const existingAchievement = await prisma.achievement.findFirst({
      where: {
        id: achievementId,
        userId: user.id,
      },
      select: { id: true },
    });

    if (!existingAchievement) {
      return NextResponse.json(
        { success: false, message: "Achievement not found." },
        { status: 404 }
      );
    }

    await prisma.achievement.delete({
      where: { id: achievementId },
    });

    return NextResponse.json({
      success: true,
      message: "Achievement deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Achievement Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete achievement." },
      { status: 500 }
    );
  }
}

