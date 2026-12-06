
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

const CONTENT_MODELS = {
  RESOURCE: "resource",
  QUESTION: "question",
  ANSWER: "answer",
};

// PATCH: Hide or restore content (admin only)
export async function PATCH(request) {
  try {
    const { user, error } = await requireAdmin(request);
    if (error) return error;

    const body = await request.json();
    const { contentType, contentId, action } = body;

    if (
      !CONTENT_MODELS[contentType] ||
      !Number.isInteger(contentId) ||
      contentId <= 0 ||
      !["HIDE", "RESTORE"].includes(action) ||
      Object.keys(body).length !== 3
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Provide contentType (RESOURCE, QUESTION, ANSWER), a positive integer contentId, and action (HIDE or RESTORE).",
        },
        { status: 400 }
      );
    }

    const model = CONTENT_MODELS[contentType];
    const isHidden = action === "HIDE";

    const result = await prisma.$transaction(async (tx) => {
      const existingContent = await tx[model].findUnique({
        where: { id: contentId },
        select: {
          id: true,
          isHidden: true,
        },
      });

      if (!existingContent) {
        return null;
      }

      if (existingContent.isHidden === isHidden) {
        return { alreadyInRequestedState: true, content: existingContent };
      }

      const updatedContent = await tx[model].update({
        where: { id: contentId },
        data: { isHidden },
      });

      await tx.auditLog.create({
        data: {
          adminId: user.id,
          action:
            action === "HIDE"
              ? `HIDE_${contentType}`
              : `RESTORE_${contentType}`,
          targetType: contentType,
          targetId: contentId,
          details: `Admin ${user.email} ${
            action === "HIDE" ? "hid" : "restored"
          } ${contentType.toLowerCase()} #${contentId}.`,
        },
      });

      return { alreadyInRequestedState: false, content: updatedContent };
    });

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: `${contentType.toLowerCase()} not found.`,
        },
        { status: 404 }
      );
    }

    if (result.alreadyInRequestedState) {
      return NextResponse.json(
        {
          success: true,
          message: `Content is already ${isHidden ? "hidden" : "visible"}.`,
          content: result.content,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `${contentType.toLowerCase()} ${
          isHidden ? "hidden" : "restored"
        } successfully.`,
        content: result.content,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin content moderation error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while moderating content.",
      },
      { status: 500 }
    );
  }
}
