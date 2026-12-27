
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";


export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) {
      return error;
    }

    const account = await prisma.googleCalendarAccount.findUnique({
      where: {
        userId: user.id,
      },
      select: {
        googleEmail: true,
        connectedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      connected: Boolean(account),
      account: account
        ? {
            googleEmail: account.googleEmail,
            connectedAt: account.connectedAt,
          }
        : null,
    });
  } catch (error) {
    console.error("Google Calendar status error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to check Google Calendar connection status.",
      },
      { status: 500 }
    );
  }
}
