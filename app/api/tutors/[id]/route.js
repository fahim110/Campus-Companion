
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";

const TEXT_FIELDS = [
  "subjects",
  "courses",
  "expertise",
  "experience",
  "availability",
  "universityName",
  "major",
  "contactNumber",
  "introduction",
  "languages",
];

const STUDY_YEARS = [
  "FRESHMAN",
  "SOPHOMORE",
  "JUNIOR",
  "SENIOR",
  "GRADUATE",
  "OTHER",
];

function normalizeProfileData(body) {
  const data = {};

  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string") {
        throw new Error(`${field} must be a string.`);
      }

      data[field] = body[field].trim() || null;
    }
  }

  if (body.yearOfStudy !== undefined) {
    if (
      body.yearOfStudy !== null &&
      !STUDY_YEARS.includes(body.yearOfStudy)
    ) {
      throw new Error("Invalid year of study.");
    }

    data.yearOfStudy = body.yearOfStudy;
  }

  for (const field of [
    "offersOnline",
    "offersInPerson",
    "emailNotifications",
  ]) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        throw new Error(`${field} must be a boolean.`);
      }

      data[field] = body[field];
    }
  }

  return data;
}

function validateForPublishing(profile) {
  const requiredFields = [
    "subjects",
    "courses",
    "expertise",
    "experience",
    "availability",
    "universityName",
    "major",
    "contactNumber",
    "introduction",
    "yearOfStudy",
  ];

  const missingFields = requiredFields.filter((field) => {
    const value = profile[field];

    return (
      value === null ||
      value === undefined ||
      (typeof value === "string" && !value.trim())
    );
  });

  if (missingFields.length > 0) {
    return `Complete these fields before publishing: ${missingFields.join(", ")}.`;
  }

  if (!profile.offersOnline && !profile.offersInPerson) {
    return "Select at least one meeting format.";
  }

  return null;
}

// GET ONE TUTOR PROFILE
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
            avatarUrl: true,
            department: true,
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

    if (tutor.status !== "PUBLISHED") {
      const { user } = await requireAuth(req);

      if (!user || user.id !== tutor.userId) {
        return NextResponse.json(
          { error: "Tutor not found." },
          { status: 404 }
        );
      }
    }

    if (tutor.user.avatarUrl?.startsWith("/api/profile/photo")) {
      tutor.user.avatarUrl = `/api/profile/photo?userId=${tutor.user.id}&v=${encodeURIComponent(tutor.user.avatarUrl.split("v=")[1] || "")}`;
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

// UPDATE TUTOR PROFILE (OWNER ONLY)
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

    let updates;

    try {
      updates = normalizeProfileData(body);
    } catch (validationError) {
      return NextResponse.json(
        { error: validationError.message },
        { status: 400 }
      );
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "At least one valid field must be provided." },
        { status: 400 }
      );
    }

    const updatedProfile = {
      ...existingTutor,
      ...updates,
    };

    if (existingTutor.status === "PUBLISHED") {
      const validationError = validateForPublishing(updatedProfile);

      if (validationError) {
        return NextResponse.json(
          { error: validationError },
          { status: 400 }
        );
      }
    }

    const tutor = await prisma.tutorProfile.update({
      where: { id: tutorId },
      data: updates,
    });

    return NextResponse.json({
      message: "Tutor profile updated successfully.",
      tutor,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Update tutor error:", error);

    return NextResponse.json(
      { error: "Something went wrong while updating the tutor profile." },
      { status: 500 }
    );
  }
}

// PUBLISH OR UNPUBLISH TUTOR PROFILE (OWNER ONLY)
export async function PATCH(req, { params }) {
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
        { error: "You can only manage your own tutor profile." },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (!["DRAFT", "PUBLISHED"].includes(body.status)) {
      return NextResponse.json(
        { error: "Status must be DRAFT or PUBLISHED." },
        { status: 400 }
      );
    }

    if (body.status === "PUBLISHED") {
      const validationError = validateForPublishing(existingTutor);

      if (validationError) {
        return NextResponse.json(
          { error: validationError },
          { status: 400 }
        );
      }
    }

    const tutor = await prisma.tutorProfile.update({
      where: { id: tutorId },
      data: {
        status: body.status,
        publishedAt:
          body.status === "PUBLISHED"
            ? existingTutor.publishedAt || new Date()
            : null,
      },
    });

    return NextResponse.json({
      message:
        body.status === "PUBLISHED"
          ? "Tutor profile published successfully."
          : "Tutor profile unpublished successfully.",
      tutor,
    });
  } catch (error) {
    unstable_rethrow(error);
    console.error("Change tutor publication status error:", error);

    return NextResponse.json(
      { error: "Something went wrong while changing tutor publication status." },
      { status: 500 }
    );
  }
}

// DELETE TUTOR PROFILE (OWNER ONLY)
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
          error:
            "This tutor profile cannot be deleted because it has existing tutoring requests.",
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
