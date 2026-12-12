
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

// GET LOGGED-IN USER'S TUTOR PROFILE
export async function GET(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const tutor = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
            department: true,
          },
        },
      },
    });

    if (!tutor) {
      return NextResponse.json(
        { error: "You have not created a tutor profile yet." },
        { status: 404 }
      );
    }

    return NextResponse.json(tutor);
  } catch (error) {
    console.error("Get my tutor profile error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving your tutor profile." },
      { status: 500 }
    );
  }
}
