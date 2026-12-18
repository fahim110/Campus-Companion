
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function GET(request) {
  try {
    // Only organizers can access analytics.
    const { user, error } = await requireRole(["ORGANIZER"], request);

    if (error) return error;

    // Make sure the organizer is verified.
    const profile = await prisma.organizerProfile.findUnique({
      where: { userId: user.id },
      select: { isVerified: true },
    });

    if (!profile?.isVerified) {
      return NextResponse.json(
        { error: "Your organizer profile is not verified." },
        { status: 403 }
      );
    }

    // Retrieve this organizer's published opportunities.
    const opportunities = await prisma.opportunity.findMany({
      where: {
        organizerId: user.id,
        isPublished: true,
      },
      select: {
        id: true,
        title: true,
        category: true,
        deadline: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const opportunityIds = opportunities.map((item) => item.id);

    // Get engagement counts grouped by opportunity and type.
    const engagementGroups =
      opportunityIds.length > 0
        ? await prisma.opportunityEngagement.groupBy({
            by: ["opportunityId", "type"],
            where: {
              opportunityId: { in: opportunityIds },
            },
            _count: {
              _all: true,
            },
          })
        : [];

    // Prepare statistics for each opportunity.
    const statsMap = {};

    for (const opportunity of opportunities) {
      statsMap[opportunity.id] = {
        views: 0,
        saves: 0,
        registrationClicks: 0,
      };
    }

    for (const group of engagementGroups) {
      const stats = statsMap[group.opportunityId];

      if (!stats) continue;

      if (group.type === "VIEW") {
        stats.views = group._count._all;
      } else if (group.type === "SAVE") {
        stats.saves = group._count._all;
      } else if (group.type === "REGISTRATION_CLICK") {
        stats.registrationClicks = group._count._all;
      }
    }

    // Combine opportunity information with its statistics.
    const opportunityAnalytics = opportunities.map((opportunity) => ({
      ...opportunity,
      ...statsMap[opportunity.id],
    }));

    // Calculate overall totals.
    const totals = opportunityAnalytics.reduce(
      (result, opportunity) => ({
        views: result.views + opportunity.views,
        saves: result.saves + opportunity.saves,
        registrationClicks:
          result.registrationClicks + opportunity.registrationClicks,
      }),
      {
        views: 0,
        saves: 0,
        registrationClicks: 0,
      }
    );

    return NextResponse.json({
      success: true,
      totals,
      opportunities: opportunityAnalytics,
    });
  } catch (error) {
    console.error("Opportunity analytics error:", error);

    return NextResponse.json(
      { error: "Could not retrieve opportunity analytics." },
      { status: 500 }
    );
  }
}
