
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// PATCH: Update a custom calendar event
export async function PATCH(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const eventId = Number(id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid event ID." },
        { status: 400 }
      );
    }

    const existingEvent = await prisma.calendarEvent.findFirst({
      where: {
        id: eventId,
        userId: user.id,
        source: "CUSTOM",
      },
    });

    if (!existingEvent) {
      return NextResponse.json(
        { success: false, message: "Calendar event not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const data = {};

    if (body.title !== undefined) {
      if (
        typeof body.title !== "string" ||
        !body.title.trim()
      ) {
        return NextResponse.json(
          { success: false, message: "Event title is required." },
          { status: 400 }
        );
      }

      data.title = body.title.trim();
    }

    if (body.description !== undefined) {
      data.description =
        typeof body.description === "string"
          ? body.description.trim()
          : null;
    }

    if (body.startsAt !== undefined) {
      if (!body.startsAt || isNaN(Date.parse(body.startsAt))) {
        return NextResponse.json(
          { success: false, message: "Invalid start date." },
          { status: 400 }
        );
      }

      data.startsAt = new Date(body.startsAt);
    }

    if (body.endsAt !== undefined) {
      if (
        body.endsAt !== null &&
        (isNaN(Date.parse(body.endsAt)) ||
          new Date(body.endsAt) <
            (data.startsAt || existingEvent.startsAt))
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid end date." },
          { status: 400 }
        );
      }

      data.endsAt = body.endsAt ? new Date(body.endsAt) : null;
    }

    if (body.allDay !== undefined) {
      if (typeof body.allDay !== "boolean") {
        return NextResponse.json(
          { success: false, message: "allDay must be true or false." },
          { status: 400 }
        );
      }

      data.allDay = body.allDay;
    }

    const event = await prisma.calendarEvent.update({
      where: { id: eventId },
      data,
    });

    return NextResponse.json({
      success: true,
      message: "Calendar event updated successfully.",
      data: event,
    });
  } catch (error) {
    console.error("Update Calendar Event Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update calendar event." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a custom calendar event
export async function DELETE(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { id } = await params;
    const eventId = Number(id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid event ID." },
        { status: 400 }
      );
    }

    const result = await prisma.calendarEvent.deleteMany({
      where: {
        id: eventId,
        userId: user.id,
        source: "CUSTOM",
      },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { success: false, message: "Calendar event not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Calendar event deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Calendar Event Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete calendar event." },
      { status: 500 }
    );
  }
}
