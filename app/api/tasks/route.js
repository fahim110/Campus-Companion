
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// GET: Get all tasks of the logged-in user
export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const courseId = searchParams.get("courseId");

    const where = {
      userId: user.id,
    };

    if (["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
      where.status = status;
    }

    if (["LOW", "MEDIUM", "HIGH"].includes(priority)) {
      where.priority = priority;
    }

    if (courseId) {
      const parsedCourseId = Number(courseId);

      if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0) {
        return NextResponse.json(
          { success: false, message: "Invalid course ID." },
          { status: 400 }
        );
      }

      where.courseId = parsedCourseId;
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        course: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: {
        dueAt: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      count: tasks.length,
      data: tasks,
    });
  } catch (error) {
    console.error("Get Tasks Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch tasks." },
      { status: 500 }
    );
  }
}

// POST: Create a new task
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();

    const {
      title,
      description,
      dueAt,
      priority = "MEDIUM",
      status = "TODO",
      courseId,
    } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, message: "Task title is required." },
        { status: 400 }
      );
    }

    if (!dueAt || isNaN(Date.parse(dueAt))) {
      return NextResponse.json(
        { success: false, message: "A valid due date is required." },
        { status: 400 }
      );
    }

    if (!["LOW", "MEDIUM", "HIGH"].includes(priority)) {
      return NextResponse.json(
        { success: false, message: "Invalid task priority." },
        { status: 400 }
      );
    }

    if (!["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
      return NextResponse.json(
        { success: false, message: "Invalid task status." },
        { status: 400 }
      );
    }

    let parsedCourseId = null;

    if (courseId !== undefined && courseId !== null && courseId !== "") {
      parsedCourseId = Number(courseId);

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
    }

    const task = await prisma.task.create({
      data: {
        userId: user.id,
        courseId: parsedCourseId,
        title: title.trim(),
        description:
          typeof description === "string" ? description.trim() : null,
        dueAt: new Date(dueAt),
        priority,
        status,
        completedAt: status === "DONE" ? new Date() : null,
      },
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

    return NextResponse.json(
      {
        success: true,
        message: "Task created successfully.",
        data: task,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create Task Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create task." },
      { status: 500 }
    );
  }
}
