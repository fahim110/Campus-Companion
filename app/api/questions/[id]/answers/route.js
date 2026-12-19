import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

// SUBMIT AN ANSWER
export async function POST(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { error: "Only students can submit answers." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const questionId = Number(id);

    if (!Number.isInteger(questionId) || questionId <= 0) {
    return NextResponse.json(
        { error: "Invalid question ID." },
        { status: 400 }
    );
    }

    const body = await req.json();

    if (!body.body?.trim()) {
      return NextResponse.json(
        { error: "Answer cannot be empty." },
        { status: 400 }
      );
    }

    const question = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.isHidden) {
      return NextResponse.json(
        { error: "Question not found." },
        { status: 404 }
      );
    }

    const answer = await prisma.answer.create({
      data: {
        body: body.body.trim(),
        questionId: questionId,
        authorId: user.id,
      },
    });

    return NextResponse.json(
      {
        message: "Answer submitted successfully.",
        answer,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Submit answer error:", error);

    return NextResponse.json(
      { error: "Could not submit answer." },
      { status: 500 }
    );
  }
}