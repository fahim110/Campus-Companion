import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

// UPDATE ANSWER
export async function PUT(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { message: "Only students can edit answers." },
        { status: 403 }
      );
    }

    const { id, answerId } = await params;
    const questionId = Number(id);
    const parsedAnswerId = Number(answerId);

    if (
      !Number.isInteger(questionId) ||
      questionId <= 0 ||
      !Number.isInteger(parsedAnswerId) ||
      parsedAnswerId <= 0
    ) {
      return NextResponse.json(
        { message: "Invalid question or answer ID." },
        { status: 400 }
      );
    }

    const answer = await prisma.answer.findFirst({
      where: {
        id: parsedAnswerId,
        questionId,
        isHidden: false,
      },
    });

    if (!answer) {
      return NextResponse.json(
        { message: "Answer not found." },
        { status: 404 }
      );
    }

    if (answer.authorId !== user.id) {
      return NextResponse.json(
        { message: "You can only edit your own answers." },
        { status: 403 }
      );
    }

    const body = await req.json();

    if (typeof body.body !== "string" || !body.body.trim()) {
      return NextResponse.json(
        { message: "Answer cannot be empty." },
        { status: 400 }
      );
    }

    const updatedAnswer = await prisma.answer.update({
      where: { id: parsedAnswerId },
      data: {
        body: body.body.trim(),
      },
    });

    return NextResponse.json({
      message: "Answer updated successfully.",
      answer: updatedAnswer,
    });
  } catch (error) {
    console.error("Update answer error:", error);

    return NextResponse.json(
      { message: "Could not update answer." },
      { status: 500 }
    );
  }
}

// DELETE ANSWER
export async function DELETE(req, { params }) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    if (user.role !== "STUDENT") {
      return NextResponse.json(
        { message: "Only students can delete answers." },
        { status: 403 }
      );
    }

    const { id, answerId } = await params;
    const questionId = Number(id);
    const parsedAnswerId = Number(answerId);

    if (
      !Number.isInteger(questionId) ||
      questionId <= 0 ||
      !Number.isInteger(parsedAnswerId) ||
      parsedAnswerId <= 0
    ) {
      return NextResponse.json(
        { message: "Invalid question or answer ID." },
        { status: 400 }
      );
    }

    const answer = await prisma.answer.findFirst({
      where: {
        id: parsedAnswerId,
        questionId,
        isHidden: false,
      },
    });

    if (!answer) {
      return NextResponse.json(
        { message: "Answer not found." },
        { status: 404 }
      );
    }

    if (answer.authorId !== user.id) {
      return NextResponse.json(
        { message: "You can only delete your own answers." },
        { status: 403 }
      );
    }

    await prisma.answer.delete({
      where: { id: parsedAnswerId },
    });

    return NextResponse.json({
      message: "Answer deleted successfully.",
    });
  } catch (error) {
    console.error("Delete answer error:", error);

    return NextResponse.json(
      { message: "Could not delete answer." },
      { status: 500 }
    );
  }
}