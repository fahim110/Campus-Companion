import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

// GET QUESTION DETAILS
export async function GET(req, { params }) {
  try {
    const { error } = await requireAuth(req);

    if (error) return error;

    const { id } = await params;
    const questionId = Number(id);

    if (!Number.isInteger(questionId) || questionId <= 0) {
    return NextResponse.json(
        { error: "Invalid question ID." },
        { status: 400 }
    );
    }

    const question = await prisma.question.findUnique({
      where: {
        id: questionId,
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
        answers: {
          where: {
            isHidden: false,
          },
          include: {
            author: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!question || question.isHidden) {
      return NextResponse.json(
        { error: "Question not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(question);
  } catch (error) {
    console.error("Get question error:", error);

    return NextResponse.json(
      { error: "Could not retrieve question." },
      { status: 500 }
    );
  }
}

// UPDATE QUESTION
export async function PUT(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const { id } = await params;
    const questionId = Number(id);

    if (!Number.isInteger(questionId) || questionId <= 0) {
      return NextResponse.json(
        { message: "Invalid question ID." },
        { status: 400 }
      );
    }

    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.isHidden) {
      return NextResponse.json(
        { message: "Question not found." },
        { status: 404 }
      );
    }

    if (question.authorId !== user.id) {
      return NextResponse.json(
        { message: "You can only edit your own questions." },
        { status: 403 }
      );
    }

    const { title, body } = await req.json();

    if (
      typeof title !== "string" ||
      typeof body !== "string" ||
      !title.trim() ||
      !body.trim()
    ) {
      return NextResponse.json(
        { message: "Title and body cannot be empty." },
        { status: 400 }
      );
    }

    const updatedQuestion = await prisma.question.update({
      where: { id: questionId },
      data: {
        title: title.trim(),
        body: body.trim(),
      },
    });

    return NextResponse.json({
      message: "Question updated successfully.",
      question: updatedQuestion,
    });
  } catch (error) {
    console.error("Update question error:", error);

    return NextResponse.json(
      { message: "Could not update question." },
      { status: 500 }
    );
  }
}

// DELETE QUESTION
export async function DELETE(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const { id } = await params;
    const questionId = Number(id);

    if (!Number.isInteger(questionId) || questionId <= 0) {
      return NextResponse.json(
        { message: "Invalid question ID." },
        { status: 400 }
      );
    }

    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.isHidden) {
      return NextResponse.json(
        { message: "Question not found." },
        { status: 404 }
      );
    }

    if (question.authorId !== user.id) {
      return NextResponse.json(
        { message: "You can only delete your own questions." },
        { status: 403 }
      );
    }

    await prisma.question.delete({
      where: { id: questionId },
    });

    return NextResponse.json({
      message: "Question deleted successfully.",
    });
  } catch (error) {
    console.error("Delete question error:", error);

    return NextResponse.json(
      { message: "Could not delete question." },
      { status: 500 }
    );
  }
}