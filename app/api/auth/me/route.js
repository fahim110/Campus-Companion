
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "Not authenticated.",
        },
        { status: 401 }
      );
    }

    const responseUser = {
      ...user,
      avatarUrl: user.avatarUrl?.startsWith("/api/profile/photo")
        ? `/api/profile/photo?userId=${user.id}&v=${encodeURIComponent(user.avatarUrl.split("v=")[1] || "")}`
        : user.avatarUrl,
    };

    return NextResponse.json(
      {
        success: true,
        user: responseUser,
      },
      { status: 200 }
    );
  } catch (error) {
    unstable_rethrow(error);
    console.error("Current user error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
      },
      { status: 500 }
    );
  }
}
