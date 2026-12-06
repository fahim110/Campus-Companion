
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// GET: Retrieve reports with optional status filtering (admin only)
export async function GET(request) {
  try {
    const { error } = await requireAdmin(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const allowedStatuses = ["OPEN", "RESOLVED", "DISMISSED"];

    if (status && !allowedStatuses.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid report status.",
        },
        { status: 400 }
      );
    }

    const reports = await prisma.report.findMany({
      where: status ? { status } : {},
      include: {
        reporter: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        resource: {
          select: {
            id: true,
            title: true,
            isHidden: true,
          },
        },
        question: {
          select: {
            id: true,
            title: true,
            isHidden: true,
          },
        },
        answer: {
          select: {
            id: true,
            body: true,
            isHidden: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Reports retrieved successfully.",
        count: reports.length,
        reports,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin reports error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while retrieving reports.",
      },
      { status: 500 }
    );
  }
}
