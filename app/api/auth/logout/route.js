
import { NextResponse } from "next/server";
import {
  deleteCurrentSession,
  clearSessionCookie,
} from "@/lib/auth";

export async function POST(request) {
  try {
    await deleteCurrentSession(request);

    const response = NextResponse.json(
      {
        success: true,
        message: "Logout successful.",
      },
      { status: 200 }
    );

    return clearSessionCookie(response);
  } catch (error) {
    console.error("Logout error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong during logout.",
      },
      { status: 500 }
    );
  }
}
