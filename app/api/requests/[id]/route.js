
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

async function getRequestId(params) {
  const { id } = await params;
  const requestId = Number(id);

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return null;
  }

  return requestId;
}

// GET REQUEST DETAILS (STUDENT OR ASSIGNED TUTOR ONLY)
export async function GET(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const requestId = await getRequestId(params);

    if (!requestId) {
      return NextResponse.json(
        { error: "Invalid request ID." },
        { status: 400 }
      );
    }

    const request = await prisma.tutoringRequest.findUnique({
      where: { id: requestId },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
        tutor: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    });

    if (!request) {
      return NextResponse.json(
        { error: "Request not found." },
        { status: 404 }
      );
    }

    const isStudent = request.studentId === user.id;
    const isTutor = request.tutor.userId === user.id;

    if (!isStudent && !isTutor) {
      return NextResponse.json(
        { error: "You are not authorized to view this request." },
        { status: 403 }
      );
    }

    return NextResponse.json(request);
  } catch (error) {
    console.error("Get tutoring request error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving the request." },
      { status: 500 }
    );
  }
}

// UPDATE REQUEST STATUS
export async function PATCH(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const requestId = await getRequestId(params);

    if (!requestId) {
      return NextResponse.json(
        { error: "Invalid request ID." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { status } = body;

    if (!["ACCEPTED", "REJECTED", "COMPLETED"].includes(status)) {
      return NextResponse.json(
        { error: "Status must be ACCEPTED, REJECTED, or COMPLETED." },
        { status: 400 }
      );
    }

    const existing = await prisma.tutoringRequest.findUnique({
      where: { id: requestId },
      include: {
        tutor: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Request not found." },
        { status: 404 }
      );
    }

    // Only the assigned tutor can update the request status
    if (existing.tutor.userId !== user.id) {
      return NextResponse.json(
        { error: "Only the assigned tutor can update this request." },
        { status: 403 }
      );
    }

    // Validate allowed status transitions
    if (
      ["ACCEPTED", "REJECTED"].includes(status) &&
      existing.status !== "PENDING"
    ) {
      return NextResponse.json(
        { error: "Only pending requests can be accepted or rejected." },
        { status: 400 }
      );
    }

    if (status === "COMPLETED" && existing.status !== "ACCEPTED") {
      return NextResponse.json(
        { error: "Only accepted requests can be marked as completed." },
        { status: 400 }
      );
    }

    const updated = await prisma.tutoringRequest.update({
      where: { id: requestId },
      data: { status },
    });

    return NextResponse.json({
      message: `Tutoring request ${status.toLowerCase()} successfully.`,
      request: updated,
    });
  } catch (error) {
    console.error("Update tutoring request error:", error);

    return NextResponse.json(
      { error: "Something went wrong while updating the request." },
      { status: 500 }
    );
  }
}

// CANCEL REQUEST (REQUESTING STUDENT ONLY)
export async function DELETE(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const requestId = await getRequestId(params);

    if (!requestId) {
      return NextResponse.json(
        { error: "Invalid request ID." },
        { status: 400 }
      );
    }

    const existing = await prisma.tutoringRequest.findUnique({
      where: { id: requestId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Request not found." },
        { status: 404 }
      );
    }

    if (existing.studentId !== user.id) {
      return NextResponse.json(
        { error: "Only the student who created this request can cancel it." },
        { status: 403 }
      );
    }

    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending requests can be cancelled." },
        { status: 400 }
      );
    }

    const updated = await prisma.tutoringRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED" },
    });

    return NextResponse.json({
      message: "Tutoring request cancelled successfully.",
      request: updated,
    });
  } catch (error) {
    console.error("Cancel tutoring request error:", error);

    return NextResponse.json(
      { error: "Something went wrong while cancelling the request." },
      { status: 500 }
    );
  }
}
