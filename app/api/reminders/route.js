
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// GET: Get reminders of the logged-in user
export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const where = {
      userId: user.id,
    };

    if (["PENDING", "SENT", "CANCELLED"].includes(status)) {
      where.status = status;
    }

    const reminders = await prisma.reminder.findMany({
      where,
      include: {
        task: {
          select: {
            id: true,
            title: true,
            dueAt: true,
            status: true,
          },
        },
        opportunity: {
          select: {
            id: true,
            title: true,
            deadline: true,
          },
        },
      },
      orderBy: {
        remindAt: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      count: reminders.length,
      data: reminders,
    });
  } catch (error) {
    console.error("Get Reminders Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch reminders." },
      { status: 500 }
    );
  }
}
