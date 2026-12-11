
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";

// GET one tutor (public)
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    const tutorId = Number(id);

    if (!Number.isInteger(tutorId) || tutorId <= 0) {
      return NextResponse.json(
        { error: "Invalid tutor ID." },
        { status: 400 }
      );
    }

    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
      include: {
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

    return NextResponse.json(tutor);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Get tutor error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving the tutor." },
      { status: 500 }
    );
  }
}

// UPDATE tutor (profile owner only)
export async function PUT(req, { params }) {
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

    const existingTutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
    });

    if (!existingTutor) {
      return NextResponse.json(
        { error: "Tutor not found." },
        { status: 404 }
      );
    }

    if (existingTutor.userId !== user.id) {
      return NextResponse.json(
        { error: "You can only update your own tutor profile." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const allowedFields = [
      "subjects",
      "courses",
      "expertise",
      "experience",
      "availability",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (
          typeof body[field] !== "string" ||
          !body[field].trim()
        ) {
          return NextResponse.json(
            { error: `${field} must be a non-empty string.` },
            { status: 400 }
          );
        }

        updates[field] = body[field].trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "At least one valid field must be provided." },
        { status: 400 }
      );
    }

    const tutor = await prisma.tutorProfile.update({
      where: { id: tutorId },
      data: updates,
    });

    return NextResponse.json(tutor);
  } catch (error) {
    unstable_rethrow(error);
    console.error("Update tutor error:", error);

    return NextResponse.json(
      { error: "Something went wrong while updating the tutor profile." },
      { status: 500 }
    );
  }
}

// DELETE tutor (profile owner only)
export async function DELETE(req, { params }) {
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

    const existingTutor = await prisma.tutorProfile.findUnique({
      where: { id: tutorId },
    });

    if (!existingTutor) {
      return NextResponse.json(
        { error: "Tutor not found." },
        { status: 404 }
      );
    }

    if (existingTutor.userId !== user.id) {
      return NextResponse.json(
        { error: "You can only delete your own tutor profile." },
        { status: 403 }
      );
    }

    await prisma.tutorProfile.delete({
      where: { id: tutorId },
    });

    return NextResponse.json({
      message: "Tutor profile deleted successfully.",
    });
  } catch (error) {
    unstable_rethrow(error);

    if (error.code === "P2003") {
      return NextResponse.json(
        {
          error: "This tutor profile cannot be deleted because it has existing tutoring requests.",
        },
        { status: 409 }
      );
    }

    console.error("Delete tutor error:", error);

    return NextResponse.json(
      { error: "Something went wrong while deleting the tutor profile." },
      { status: 500 }
    );
  }
}
