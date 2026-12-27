import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

// GET ALL RATINGS FOR A TUTOR
export async function GET(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const { id } = await params;
    const tutorId = Number(id);

    if (!Number.isInteger(tutorId) || tutorId <= 0) {
      return NextResponse.json(
        { error: "Invalid tutor ID." },
        { status: 400 }
      );
    }

    // Check whether the tutor profile exists
    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
      select: {
        id: true,
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!tutor) {
      return NextResponse.json(
        { error: "Tutor not found." },
        { status: 404 }
      );
    }

    // Retrieve all ratings for this tutor
    const ratings = await prisma.tutorRating.findMany({
      where: { tutorId },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // Count completed tutoring sessions
    const totalSessions = await prisma.tutoringRequest.count({
      where: {
        tutorId,
        status: "COMPLETED",
      },
    });

    // Calculate average rating
    const totalRatings = ratings.length;

    const averageRating =
      totalRatings > 0
        ? Number(
            (
              ratings.reduce((sum, item) => sum + item.rating, 0) /
              totalRatings
            ).toFixed(1)
          )
        : 0;

    return NextResponse.json({
      tutor: {
        id: tutor.id,
        name: tutor.user.name,
      },
      summary: {
        averageRating,
        totalRatings,
        totalSessions,
      },
      ratings,
    });
  } catch (error) {
    console.error("Get tutor ratings error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving tutor ratings." },
      { status: 500 }
    );
  }
}