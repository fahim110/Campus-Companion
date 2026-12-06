
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// PATCH: Resolve or dismiss a report (admin only)
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAdmin(request);
    if (error) return error;

    const { id } = await params;
    const reportId = Number(id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid report ID." },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (
      !["RESOLVE", "DISMISS"].includes(body.action) ||
      Object.keys(body).some(
        (key) => !["action", "reviewNote"].includes(key)
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide action as RESOLVE or DISMISS and an optional reviewNote.",
        },
        { status: 400 }
      );
    }

    if (
      body.reviewNote !== undefined &&
      (typeof body.reviewNote !== "string" || body.reviewNote.length > 10000)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Review note must be a string of at most 10000 characters.",
        },
        { status: 400 }
      );
    }

    const report = await prisma.report.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      return NextResponse.json(
        { success: false, message: "Report not found." },
        { status: 404 }
      );
    }

    if (report.status !== "OPEN") {
      return NextResponse.json(
        {
          success: false,
          message: "This report has already been reviewed.",
        },
        { status: 409 }
      );
    }

    const newStatus =
      body.action === "RESOLVE" ? "RESOLVED" : "DISMISSED";

    const updatedReport = await prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: {
          status: newStatus,
          reviewedById: user.id,
          reviewNote: body.reviewNote?.trim() || null,
          reviewedAt: new Date(),
        },
        include: {
          reporter: {
            select: { id: true, name: true, email: true },
          },
          reviewedBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          adminId: user.id,
          action:
            body.action === "RESOLVE"
              ? "RESOLVE_REPORT"
              : "DISMISS_REPORT",
          targetType: "REPORT",
          targetId: reportId,
          details: `Admin ${user.email} ${body.action.toLowerCase()}d report #${reportId}.`,
        },
      });

      return updated;
    });

    return NextResponse.json(
      {
        success: true,
        message: `Report ${newStatus.toLowerCase()} successfully.`,
        report: updatedReport,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin report review error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while reviewing the report.",
      },
      { status: 500 }
    );
  }
}
