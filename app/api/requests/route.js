
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { Resend } from "resend";

const ALLOWED_DURATIONS = [30, 45, 60, 90, 120];
const ALLOWED_FORMATS = ["ONLINE", "IN_PERSON"];

// CREATE A TUTORING REQUEST
export async function POST(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only students can create tutoring requests." },
        { status: 403 }
      );
    }

    const body = await req.json();

    const {
      tutorId,
      subject,
      course,
      description,
      preferredDate,
      preferredTime,
      durationMinutes,
      meetingFormat,
    } = body;

    if (
      !tutorId ||
      !subject?.trim() ||
      !course?.trim() ||
      !description?.trim() ||
      !preferredDate ||
      !preferredTime?.trim() ||
      durationMinutes === undefined ||
      !meetingFormat
    ) {
      return NextResponse.json(
        { error: "All tutoring request fields are required." },
        { status: 400 }
      );
    }

    const numericTutorId = Number(tutorId);

    if (!Number.isInteger(numericTutorId) || numericTutorId <= 0) {
      return NextResponse.json(
        { error: "Invalid tutor ID." },
        { status: 400 }
      );
    }

    if (!ALLOWED_DURATIONS.includes(Number(durationMinutes))) {
      return NextResponse.json(
        { error: "Duration must be 30, 45, 60, 90, or 120 minutes." },
        { status: 400 }
      );
    }

    if (!ALLOWED_FORMATS.includes(meetingFormat)) {
      return NextResponse.json(
        { error: "Meeting format must be ONLINE or IN_PERSON." },
        { status: 400 }
      );
    }

    // Validate preferred date
    if (
      typeof preferredDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)
    ) {
      return NextResponse.json(
        { error: "Preferred date must use YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    const parsedDate = new Date(`${preferredDate}T00:00:00.000Z`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== preferredDate
    ) {
      return NextResponse.json(
        { error: "Invalid preferred date." },
        { status: 400 }
      );
    }

    if (preferredDate < new Date().toISOString().slice(0, 10)) {
      return NextResponse.json(
        { error: "Preferred date cannot be in the past." },
        { status: 400 }
      );
    }

    // Find tutor
    const tutor = await prisma.tutorProfile.findUnique({
      where: { id: numericTutorId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!tutor || tutor.status !== "PUBLISHED") {
      return NextResponse.json(
        { error: "Tutor not found." },
        { status: 404 }
      );
    }

    // Prevent students from requesting themselves
    if (tutor.userId === user.id) {
      return NextResponse.json(
        { error: "You cannot send a tutoring request to yourself." },
        { status: 400 }
      );
    }

    // Check tutor's supported meeting format
    if (
      (meetingFormat === "ONLINE" && !tutor.offersOnline) ||
      (meetingFormat === "IN_PERSON" && !tutor.offersInPerson)
    ) {
      return NextResponse.json(
        { error: "This tutor does not offer the selected meeting format." },
        { status: 400 }
      );
    }

    const request = await prisma.tutoringRequest.create({
      data: {
        studentId: user.id,
        tutorId: numericTutorId,
        subject: subject.trim(),
        course: course.trim(),
        description: description.trim(),
        preferredDate: parsedDate,
        preferredTime: preferredTime.trim(),
        durationMinutes: Number(durationMinutes),
        meetingFormat,
      },
    });

        // Send email notification to tutor
    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);

        const { error: emailError } = await resend.emails.send({
          from: "Campus Companion <onboarding@resend.dev>",
          to: [tutor.user.email],
          subject: "You received a new tutoring request!",
          text: `
    Hello ${tutor.user.name},

    You have received a new tutoring request from ${user.name}.

    Student contact information:
    Email: ${user.email}
    Student ID: ${user.studentId || "Not provided"}
    Department: ${user.department || "Not provided"}

    Course: ${request.course}
    Subject: ${request.subject}
    Description: ${request.description}
    Preferred Date: ${preferredDate}
    Preferred Time: ${request.preferredTime}
    Duration: ${request.durationMinutes} minutes
    Meeting Format: ${request.meetingFormat}

    Please log in to Campus Companion to review this request.

    Campus Companion Team
          `,
        });

        if (emailError) {
          console.error("Resend email error:", emailError);
        }
      } catch (emailError) {
        console.error("Email notification failed:", emailError);
      }
    }

    return NextResponse.json(
      {
        message: "Tutoring request submitted successfully.",
        request,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create tutoring request error:", error);

    return NextResponse.json(
      { error: "Something went wrong while creating the tutoring request." },
      { status: 500 }
    );
  }
}

// GET AUTHENTICATED USER'S TUTORING REQUESTS
export async function GET(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    // Find the tutor profile owned by the logged-in user, if one exists
    const tutorProfile = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    const where = {
      OR: [
        { studentId: user.id },
        ...(tutorProfile ? [{ tutorId: tutorProfile.id }] : []),
      ],
    };

    const requests = await prisma.tutoringRequest.findMany({
      where,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
            studentId: true,
            department: true,
            avatarUrl: true,
          },
        },
        tutor: {
          select: {
            id: true,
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
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const requestsWithPhotoUrls = requests.map((item) => ({
      ...item,
      student: {
        ...item.student,
        avatarUrl: item.student.avatarUrl?.startsWith("/api/profile/photo")
          ? `/api/profile/photo?userId=${item.student.id}&v=${encodeURIComponent(item.student.avatarUrl.split("v=")[1] || "")}`
          : item.student.avatarUrl,
      },
      tutor: {
        ...item.tutor,
        user: {
          ...item.tutor.user,
          avatarUrl: item.tutor.user.avatarUrl?.startsWith("/api/profile/photo")
            ? `/api/profile/photo?userId=${item.tutor.user.id}&v=${encodeURIComponent(item.tutor.user.avatarUrl.split("v=")[1] || "")}`
            : item.tutor.user.avatarUrl,
        },
      },
    }));
    return NextResponse.json(requestsWithPhotoUrls);
  } catch (error) {
    console.error("Get tutoring requests error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving tutoring requests." },
      { status: 500 }
    );
  }
}
