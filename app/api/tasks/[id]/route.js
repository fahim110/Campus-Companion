
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// PATCH: Update an existing task
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const taskId = Number(id);

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid task ID." },
        { status: 400 }
      );
    }

    const existingTask = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
    });

    if (!existingTask) {
      return NextResponse.json(
        { success: false, message: "Task not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const { title, description, dueAt, priority, status, courseId } = body;

    const data = {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return NextResponse.json(
          { success: false, message: "Invalid task title." },
          { status: 400 }
        );
      }
      data.title = title.trim();
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        return NextResponse.json(
          { success: false, message: "Invalid description." },
          { status: 400 }
        );
      }
      data.description = description?.trim() || null;
    }

    if (dueAt !== undefined) {
      if (!dueAt || isNaN(Date.parse(dueAt))) {
        return NextResponse.json(
          { success: false, message: "Invalid due date." },
          { status: 400 }
        );
      }
      data.dueAt = new Date(dueAt);
    }

    if (priority !== undefined) {
      if (!["LOW", "MEDIUM", "HIGH"].includes(priority)) {
        return NextResponse.json(
          { success: false, message: "Invalid task priority." },
          { status: 400 }
        );
      }
      data.priority = priority;
    }

    if (status !== undefined) {
      if (!["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
        return NextResponse.json(
          { success: false, message: "Invalid task status." },
          { status: 400 }
        );
      }
      data.status = status;
      data.completedAt = status === "DONE" ? new Date() : null;
    }

    if (courseId !== undefined) {
      if (courseId === null || courseId === "") {
        data.courseId = null;
      } else {
        const parsedCourseId = Number(courseId);

        if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
          return NextResponse.json(
            { success: false, message: "Invalid course ID." },
            { status: 400 }
          );
        }

        const courseExists = await prisma.course.findUnique({
          where: { id: parsedCourseId },
          select: { id: true },
        });

        if (!courseExists) {
          return NextResponse.json(
            { success: false, message: "Selected course does not exist." },
            { status: 400 }
          );
        }

        data.courseId = parsedCourseId;
      }
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { success: false, message: "No valid fields provided." },
        { status: 400 }
      );
    }

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data,
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Task updated successfully.",
      data: updatedTask,
    });
  } catch (error) {
    console.error("Update Task Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update task." },
      { status: 500 }
    );
  }
}

// DELETE: Delete an existing task
export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const taskId = Number(id);

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid task ID." },
        { status: 400 }
      );
    }

    const existingTask = await prisma.task.findFirst({
      where: { id: taskId, userId: user.id },
    });

    if (!existingTask) {
      return NextResponse.json(
        { success: false, message: "Task not found." },
        { status: 404 }
      );
    }

    await prisma.task.delete({
      where: { id: taskId },
    });

    return NextResponse.json({
      success: true,
      message: "Task deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Task Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete task." },
      { status: 500 }
    );
  }
}
