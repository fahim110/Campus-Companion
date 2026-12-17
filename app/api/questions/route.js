import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

// GET ALL QUESTIONS
export async function GET(req) {
  try {
    const { error } = await requireAuth(req);

    if (error) return error;

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get("courseId");

    if (courseId && (!Number.isInteger(Number(courseId)) || Number(courseId) <= 0)) {
    return NextResponse.json(
        { error: "Invalid course ID." },
        { status: 400 }
    );
    }

    const questions = await prisma.question.findMany({
      where: {
        isHidden: false,
        ...(courseId && { courseId: Number(courseId) }),
      },
      include: {
        course: {
          select: {
            code: true,
            name: true,
          },
        },
        author: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
          },
        },
        _count: {
          select: {
            answers: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(questions);
  } catch (error) {
    console.error("Get questions error:", error);

    return NextResponse.json(
      { error: "Could not retrieve questions." },
      { status: 500 }
    );
  }
}

// CREATE A QUESTION
export async function POST(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only students can create questions." },
        { status: 403 }
      );
    }

    const body = await req.json();

    const { title, body: questionBody, courseId } = body;

    if (!title?.trim() || !questionBody?.trim() || !courseId) {
    return NextResponse.json(
        { error: "Title, question, and course are required." },
        { status: 400 }
    );
    }

    if (!Number.isInteger(Number(courseId)) || Number(courseId) <= 0) {
    return NextResponse.json(
        { error: "Invalid course ID." },
        { status: 400 }
    );
    }

    const course = await prisma.course.findUnique({
    where: {
        id: Number(courseId),
    },
    });

    if (!course) {
    return NextResponse.json(
        { error: "Course not found." },
        { status: 404 }
    );
    }

    const question = await prisma.question.create({
      data: {
        title: title.trim(),
        body: questionBody.trim(),
        courseId: Number(courseId),
        authorId: user.id,
      },
    });

    return NextResponse.json(
      {
        message: "Question created successfully.",
        question,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create question error:", error);

    return NextResponse.json(
      { error: "Could not create question." },
      { status: 500 }
    );
  }
}