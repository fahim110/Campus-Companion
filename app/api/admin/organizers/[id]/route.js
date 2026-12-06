
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// PATCH: Approve or reject an organizer profile (admin only)
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAdmin(request);
    if (error) return error;

    const { id } = await params;
    const organizerId = Number(id);

    if (!Number.isInteger(organizerId) || organizerId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid organizer ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (
      !["APPROVE", "REJECT"].includes(body.action) ||
      Object.keys(body).length !== 1
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide action as either APPROVE or REJECT.",
        },
        { status: 400 }
      );
    }

    const organizer = await prisma.organizerProfile.findUnique({
      where: { id: organizerId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });

    if (!organizer) {
      return NextResponse.json(
        { success: false, message: "Organizer profile not found." },
        { status: 404 }
      );
    }

    if (body.action === "APPROVE" && organizer.isVerified) {
      return NextResponse.json(
        {
          success: true,
          message: "Organizer is already verified.",
          organizer,
        },
        { status: 200 }
      );
    }



    const result = await prisma.$transaction(async (tx) => {
      let updatedOrganizer;

      if (body.action === "APPROVE") {
        updatedOrganizer = await tx.organizerProfile.update({
          where: { id: organizerId },
          data: {
            isVerified: true,
            verifiedById: user.id,
            verifiedAt: new Date(),
          },
        });

        await tx.user.update({
          where: { id: organizer.userId },
          data: { role: "ORGANIZER" },
        });
        
        } else {
            updatedOrganizer = await tx.organizerProfile.update({
                where: { id: organizerId },
                data: {
                isVerified: false,
                verifiedById: null,
                verifiedAt: null,
                },
            });

            await tx.user.update({
                where: { id: organizer.userId },
                data: { role: "STUDENT" },
            });
        }

      await tx.auditLog.create({
        data: {
          adminId: user.id,
          action:
            body.action === "APPROVE"
              ? "VERIFY_ORGANIZER"
              : "REJECT_ORGANIZER",
          targetType: "ORGANIZER_PROFILE",
          targetId: organizerId,
          details: `Admin ${user.email} ${
            body.action === "APPROVE" ? "approved" : "rejected"
          } organizer profile for ${organizer.user.email}.`,
        },
      });

      return updatedOrganizer;
    });

    return NextResponse.json(
      {
        success: true,
        message:
          body.action === "APPROVE"
            ? "Organizer approved successfully."
            : "Organizer rejected successfully.",
        organizer: result,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Organizer verification error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while processing the organizer.",
      },
      { status: 500 }
    );
  }
}
