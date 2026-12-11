
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const body = await req.json();

    const { subjects, courses, expertise, experience, availability } = body;

    if (
      typeof subjects !== "string" ||
      !subjects.trim() ||
      typeof courses !== "string" ||
      !courses.trim() ||
      typeof expertise !== "string" ||
      !expertise.trim() ||
      typeof experience !== "string" ||
      !experience.trim() ||
      typeof availability !== "string" ||
      !availability.trim()
    ) {
      return NextResponse.json(
        { error: "All tutor profile fields are required." },
        { status: 400 }
      );
    }

    const existingProfile = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
    });

    if (existingProfile) {
      return NextResponse.json(
        { error: "You already have a tutor profile." },
        { status: 409 }
      );
    }

    const tutor = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        subjects: subjects.trim(),
        courses: courses.trim(),
        expertise: expertise.trim(),
        experience: experience.trim(),
        availability: availability.trim(),
      },
    });

    return NextResponse.json(tutor, { status: 201 });
  } catch (error) {
    console.error("Create tutor profile error:", error);

    return NextResponse.json(
      { error: "Something went wrong while creating the tutor profile." },
      { status: 500 }
    );
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    const subject = searchParams.get("subject")?.trim();
    const course = searchParams.get("course")?.trim();

    const tutors = await prisma.tutorProfile.findMany({
      where: {
        ...(subject && {
          subjects: { contains: subject },
        }),
        ...(course && {
          courses: { contains: course },
        }),
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(tutors);
  } catch (error) {
    console.error("Get tutors error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving tutors." },
      { status: 500 }
    );
  }
}
