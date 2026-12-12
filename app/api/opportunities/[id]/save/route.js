import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function POST(request, { params }) {
  try {
    const { user, error } = await requireRole(["STUDENT"], request);
    if (error) return error;

    const { id } = await params;
    const opportunityId = Number(id);

    if (!Number.isInteger(opportunityId) || opportunityId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid opportunity ID." },
        { status: 400 }
      );
    }

    const opportunity = await prisma.opportunity.findFirst({
      where: {
        id: opportunityId,
        isPublished: true,
      },
      select: { id: true },
    });

    if (!opportunity) {
      return NextResponse.json(
        { success: false, message: "Opportunity not found." },
        { status: 404 }
      );
    }

    const existing = await prisma.savedOpportunity.findUnique({
      where: {
        userId_opportunityId: {
          userId: user.id,
          opportunityId,
        },
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "Opportunity is already saved.",
        saved: true,
      });
    }

    await prisma.$transaction([
      prisma.savedOpportunity.create({
        data: {
          userId: user.id,
          opportunityId,
          status: "SAVED",
        },
      }),
      prisma.opportunityEngagement.create({
        data: {
          opportunityId,
          userId: user.id,
          type: "SAVE",
        },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        message: "Opportunity saved successfully.",
        saved: true,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Save opportunity error:", error);

    return NextResponse.json(
      { success: false, message: "Could not save this opportunity." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireRole(["STUDENT"], request);
    if (error) return error;

    const { id } = await params;
    const opportunityId = Number(id);

    if (!Number.isInteger(opportunityId) || opportunityId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid opportunity ID." },
        { status: 400 }
      );
    }

    await prisma.savedOpportunity.deleteMany({
      where: {
        userId: user.id,
        opportunityId,
        status: "SAVED",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Saved opportunity removed.",
      saved: false,
    });
  } catch (error) {
    console.error("Unsave opportunity error:", error);

    return NextResponse.json(
      { success: false, message: "Could not remove this saved opportunity." },
      { status: 500 }
    );
  }
}