import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

async function getRatingId(params) {
  const { id } = await params;
  const ratingId = Number(id);

  if (!Number.isInteger(ratingId) || ratingId <= 0) {
    return null;
  }

  return ratingId;
}

// EDIT AN EXISTING TUTOR RATING
export async function PUT(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const ratingId = await getRatingId(params);

    if (!ratingId) {
      return NextResponse.json(
        { error: "Invalid rating ID." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { rating, comment } = body;

    const numericRating = Number(rating);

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

    const existingRating = await prisma.tutorRating.findUnique({
      where: { id: ratingId },
    });

    if (!existingRating) {
      return NextResponse.json(
        { error: "Rating not found." },
        { status: 404 }
      );
    }

    if (existingRating.studentId !== user.id) {
      return NextResponse.json(
        { error: "You can only edit your own ratings." },
        { status: 403 }
      );
    }

    const updatedRating = await prisma.tutorRating.update({
      where: { id: ratingId },
      data: {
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

    return NextResponse.json({
      message: "Tutor rating updated successfully.",
      rating: updatedRating,
    });
  } catch (error) {
    console.error("Update tutor rating error:", error);

    return NextResponse.json(
      { error: "Something went wrong while updating the rating." },
      { status: 500 }
    );
  }
}

// DELETE AN EXISTING TUTOR RATING
export async function DELETE(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const ratingId = await getRatingId(params);

    if (!ratingId) {
      return NextResponse.json(
        { error: "Invalid rating ID." },
        { status: 400 }
      );
    }

    const existingRating = await prisma.tutorRating.findUnique({
      where: { id: ratingId },
    });

    if (!existingRating) {
      return NextResponse.json(
        { error: "Rating not found." },
        { status: 404 }
      );
    }

    if (existingRating.studentId !== user.id) {
      return NextResponse.json(
        { error: "You can only delete your own ratings." },
        { status: 403 }
      );
    }

    await prisma.tutorRating.delete({
      where: { id: ratingId },
    });

    return NextResponse.json({
      message: "Tutor rating deleted successfully.",
    });
  } catch (error) {
    console.error("Delete tutor rating error:", error);

    return NextResponse.json(
      { error: "Something went wrong while deleting the rating." },
      { status: 500 }
    );
  }
}