
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

// GET: Retrieve administrative audit logs (admin only)
export async function GET(request) {
  try {
    const { error } = await requireAdmin(request);
    if (error) return error;

    const logs = await prisma.auditLog.findMany({
      include: {
        admin: {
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

    return NextResponse.json(
      {
        success: true,
        message: "Audit logs retrieved successfully.",
        count: logs.length,
        logs,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Admin audit logs error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while retrieving audit logs.",
      },
      { status: 500 }
    );
  }
}
