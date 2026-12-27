
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// GET: Retrieve all organizer profiles (admin only)
export async function GET(request) {
  try {
    const { error } = await requireAdmin(request);
    if (error) return error;

    const organizers = await prisma.organizerProfile.findMany({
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
        verifiedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const rejectedLogs = await prisma.auditLog.findMany({
  where: {
    targetType: "ORGANIZER_PROFILE",
    action: "REJECT_ORGANIZER",
  },
  select: {
    targetId: true,
  },
});

const rejectedIds = new Set(
  rejectedLogs.map((log) => log.targetId)
);

const visibleOrganizers = organizers.filter(
  (organizer) =>
    organizer.isVerified || !rejectedIds.has(organizer.id)
);

    return NextResponse.json(
      {
        success: true,
        message: "Organizer profiles retrieved successfully.",
        count: organizers.length,
        organizers: visibleOrganizers,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin organizers error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while retrieving organizers.",
      },
      { status: 500 }
    );
  }
}
