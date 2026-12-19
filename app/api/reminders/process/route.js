import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authorization = request.headers.get("authorization");

    if (!cronSecret) {
      return NextResponse.json(
        { success: false, message: "CRON_SECRET is not configured." },
        { status: 500 }
      );
    }

    if (authorization !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 }
      );
    }

    const now = new Date();

    const result = await prisma.reminder.updateMany({
      where: {
        status: "PENDING",
        remindAt: { lte: now },
      },
      data: {
        status: "SENT",
        sentAt: now,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Due reminders have been processed.",
      processedCount: result.count,
    });
  } catch (error) {
    console.error("Process Reminders Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process reminders.",
      },
      { status: 500 }
    );
  }
}