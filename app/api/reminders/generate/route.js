import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

const REMINDER_OFFSETS = [
  { hours: 24, label: "24 hours" },
  { hours: 1, label: "1 hour" },
];

export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const now = new Date();
    const created = [];

    // Get the logged-in user's incomplete tasks
    const tasks = await prisma.task.findMany({
      where: {
        userId: user.id,
        status: { not: "DONE" },
        dueAt: { gt: now },
      },
    });

    for (const task of tasks) {
      for (const offset of REMINDER_OFFSETS) {
        const remindAt = new Date(
          task.dueAt.getTime() - offset.hours * 60 * 60 * 1000
        );

        if (remindAt <= now) continue;

        const message = `Your task "${task.title}" is due in ${offset.label}.`;

        const existing = await prisma.reminder.findFirst({
          where: {
            userId: user.id,
            taskId: task.id,
            remindAt,
          },
        });

        if (!existing) {
          const reminder = await prisma.reminder.create({
            data: {
              userId: user.id,
              taskId: task.id,
              message,
              remindAt,
              channel: "IN_APP",
              status: "PENDING",
            },
          });

          created.push(reminder);
        }
      }
    }

    // Get opportunities saved by this user
    const savedOpportunities = await prisma.savedOpportunity.findMany({
      where: {
        userId: user.id,
        status: { notIn: ["REJECTED", "WITHDRAWN"] },
        opportunity: {
          isPublished: true,
          deadline: { gt: now },
        },
      },
      include: {
        opportunity: true,
      },
    });

    for (const saved of savedOpportunities) {
      const opportunity = saved.opportunity;

      for (const offset of REMINDER_OFFSETS) {
        const remindAt = new Date(
          opportunity.deadline.getTime() -
            offset.hours * 60 * 60 * 1000
        );

        if (remindAt <= now) continue;

        const message = `The opportunity "${opportunity.title}" deadline is in ${offset.label}.`;

        const existing = await prisma.reminder.findFirst({
          where: {
            userId: user.id,
            opportunityId: opportunity.id,
            remindAt,
          },
        });

        if (!existing) {
          const reminder = await prisma.reminder.create({
            data: {
              userId: user.id,
              opportunityId: opportunity.id,
              message,
              remindAt,
              channel: "IN_APP",
              status: "PENDING",
            },
          });

          created.push(reminder);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: "Reminder generation completed.",
      createdCount: created.length,
      data: created,
    });
  } catch (error) {
    console.error("Generate Reminders Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate reminders.",
      },
      { status: 500 }
    );
  }
}