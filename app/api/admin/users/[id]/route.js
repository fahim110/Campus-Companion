
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// PATCH: Activate or deactivate a user account (admin only)
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAdmin(request);
    if (error) return error;

    const { id } = await params;
    const userId = Number(id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid user ID." },
        { status: 400 }
      );
    }

    // Prevent administrators from changing their own account status
    if (user.id === userId) {
      return NextResponse.json(
        {
          success: false,
          message: "You cannot change your own account status.",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (
      typeof body.isActive !== "boolean" ||
      Object.keys(body).length !== 1
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide only isActive as a boolean value.",
        },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "User not found." },
        { status: 404 }
      );
    }

    if (targetUser.isActive === body.isActive) {
      return NextResponse.json(
        {
          success: true,
          message: `User account is already ${
            body.isActive ? "active" : "inactive"
          }.`,
          user: targetUser,
        },
        { status: 200 }
      );
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { isActive: body.isActive },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
        },
      });

      // Revoke all existing sessions when deactivating an account
      if (!body.isActive) {
        await tx.session.deleteMany({
          where: { userId },
        });
      }

      await tx.auditLog.create({
        data: {
          adminId: user.id,
          action: body.isActive
            ? "ACTIVATE_USER"
            : "DEACTIVATE_USER",
          targetType: "USER",
          targetId: userId,
          details: `Admin ${user.email} ${
            body.isActive ? "activated" : "deactivated"
          } user ${targetUser.email}.`,
        },
      });

      return updated;
    });

    return NextResponse.json(
      {
        success: true,
        message: `User account ${
          body.isActive ? "activated" : "deactivated"
        } successfully.`,
        user: updatedUser,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin user update error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while updating the user.",
      },
      { status: 500 }
    );
  }
}
