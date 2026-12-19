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

    await prisma.opportunityEngagement.create({
      data: {
        opportunityId,
        userId: user.id,
        type: "REGISTRATION_CLICK",
      },
    });

    return NextResponse.json({
      success: true,
      message: "Registration click recorded.",
    });
  } catch (error) {
    console.error("Registration click tracking error:", error);

    return NextResponse.json(
      { success: false, message: "Could not record registration click." },
      { status: 500 }
    );
  }
}