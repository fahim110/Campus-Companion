import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

// SUBMIT A TUTOR RATING
export async function POST(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const body = await req.json();
    const { requestId, rating, comment } = body;

    const numericRequestId = Number(requestId);
    const numericRating = Number(rating);

    if (
      !Number.isInteger(numericRequestId) ||
      numericRequestId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid tutoring request ID." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      return NextResponse.json(
        { error: "Rating must be an integer between 1 and 5." },
        { status: 400 }
      );
    }

    if (comment !== undefined && comment !== null && typeof comment !== "string") {
      return NextResponse.json(
        { error: "Comment must be a string." },
        { status: 400 }
      );
    }

    // Find the tutoring request
    const request = await prisma.tutoringRequest.findUnique({
      where: { id: numericRequestId },
      include: {
        tutor: true,
      },
    });

    if (!request) {
      return NextResponse.json(
        { error: "Tutoring request not found." },
        { status: 404 }
      );
    }

    // Ensure the request belongs to the authenticated student
    if (request.studentId !== user.id) {
      return NextResponse.json(
        { error: "You can only rate your own tutoring requests." },
        { status: 403 }
      );
    }

    // Only completed requests can be rated
    if (request.status !== "COMPLETED") {
      return NextResponse.json(
        { error: "You can only rate completed tutoring sessions." },
        { status: 400 }
      );
    }

    // Prevent duplicate ratings
    const existingRating = await prisma.tutorRating.findUnique({
      where: { requestId: numericRequestId },
    });

    if (existingRating) {
      return NextResponse.json(
        { error: "You have already rated this tutoring session." },
        { status: 409 }
      );
    }

    const tutorRating = await prisma.tutorRating.create({
      data: {
        requestId: numericRequestId,
        studentId: user.id,
        tutorId: request.tutorId,
        rating: numericRating,
        comment: comment?.trim() || null,
      },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Tutor rating submitted successfully.",
        rating: tutorRating,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Submit tutor rating error:", error);

    return NextResponse.json(
      { error: "Something went wrong while submitting the rating." },
      { status: 500 }
    );
  }
}

// GET A STUDENT'S RATING FOR A SPECIFIC REQUEST
export async function GET(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const { searchParams } = new URL(req.url);
    const requestId = Number(searchParams.get("requestId"));

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return NextResponse.json(
        { error: "A valid requestId query parameter is required." },
        { status: 400 }
      );
    }

    const request = await prisma.tutoringRequest.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      return NextResponse.json(
        { error: "Tutoring request not found." },
        { status: 404 }
      );
    }

    if (request.studentId !== user.id) {
      return NextResponse.json(
        { error: "You are not authorized to view this rating." },
        { status: 403 }
      );
    }

    const rating = await prisma.tutorRating.findUnique({
      where: { requestId },
    });

    return NextResponse.json({ rating });
  } catch (error) {
    console.error("Get tutor rating error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving the rating." },
      { status: 500 }
    );
  }
}