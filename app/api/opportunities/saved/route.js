
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function GET(request) {
  try {
    const { user, error } = await requireRole(["STUDENT"], request);
    if (error) return error;

    const savedOpportunities = await prisma.savedOpportunity.findMany({
      where: {
        userId: user.id,
      },
      orderBy: {
        savedAt: "desc",
      },
      include: {
        opportunity: {
          include: {
            organizer: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      opportunities: savedOpportunities.map((item) => ({
        ...item.opportunity,
        savedAt: item.savedAt,
        status: item.status,
        notes: item.notes,
        appliedAt: item.appliedAt,
      })),
    });
  } catch (error) {
    console.error("Get saved opportunities error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not retrieve saved opportunities.",
      },
      { status: 500 }
    );
  }
}
