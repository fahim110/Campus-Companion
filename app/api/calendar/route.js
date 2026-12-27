
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

// GET: Fetch calendar events, tasks, and saved opportunities
export async function GET(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const type = searchParams.get("type");

    const validTypes = ["EVENT", "TASK", "OPPORTUNITY"];

    if (type && !validTypes.includes(type)) {
      return NextResponse.json(
        { success: false, message: "Invalid calendar type." },
        { status: 400 }
      );
    }

    const startDate = from ? new Date(from) : null;
    const endDate = to ? new Date(to) : null;

    if (
      (from && isNaN(startDate.getTime())) ||
      (to && isNaN(endDate.getTime())) ||
      (startDate && endDate && startDate > endDate)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid calendar date range." },
        { status: 400 }
      );
    }

    const dateFilter = {};
    if (startDate || endDate) {
      if (startDate) dateFilter.gte = startDate;
      if (endDate) dateFilter.lte = endDate;
    }

    const includeEvents = !type || type === "EVENT";
    const includeTasks = !type || type === "TASK";
    const includeOpportunities = !type || type === "OPPORTUNITY";

    const [events, tasks, savedOpportunities] = await Promise.all([
      includeEvents
        ? prisma.calendarEvent.findMany({
            where: {
              userId: user.id,
              ...(startDate || endDate ? { startsAt: dateFilter } : {}),
            },
            orderBy: { startsAt: "asc" },
          })
        : [],

      includeTasks
        ? prisma.task.findMany({
            where: {
              userId: user.id,
              ...(startDate || endDate ? { dueAt: dateFilter } : {}),
            },
            include: {
              course: {
                select: { id: true, code: true, name: true },
              },
            },
            orderBy: { dueAt: "asc" },
          })
        : [],

      includeOpportunities
        ? prisma.savedOpportunity.findMany({
            where: {
              userId: user.id,
              status: {
                notIn: ["REJECTED", "WITHDRAWN"],
              },
              opportunity: {
                OR: [
                  {
                    startsAt: dateFilter,
                    ...(startDate || endDate ? {} : {}),
                  },
                  {
                    startsAt: null,
                    deadline: dateFilter,
                  },
                ],
              },
            },
            include: {
              opportunity: true,
            },
          })
        : [],
    ]);

    const calendarData = [
      ...events.map((event) => ({
        id: `event-${event.id}`,
        originalId: event.id,
        type: "EVENT",
        title: event.title,
        description: event.description,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        allDay: event.allDay,
        source: event.source,
        location: null,
        editable: event.source === "CUSTOM",
      })),

      ...tasks.map((task) => ({
        id: `task-${task.id}`,
        originalId: task.id,
        type: "TASK",
        title: task.title,
        description: task.description,
        startsAt: task.dueAt,
        endsAt: null,
        allDay: false,
        priority: task.priority,
        status: task.status,
        course: task.course,
        editable: false,
      })),

      ...savedOpportunities.map(({ opportunity, status }) => ({
        id: `opportunity-${opportunity.id}`,
        originalId: opportunity.id,
        type: "OPPORTUNITY",
        title: opportunity.title,
        description: opportunity.description,
        startsAt: opportunity.startsAt || opportunity.deadline,
        endsAt: opportunity.endsAt,
        allDay: false,
        location: opportunity.locationName,
        status,
        editable: false,
      })),
    ];

    calendarData.sort(
      (a, b) => new Date(a.startsAt) - new Date(b.startsAt)
    );

    return NextResponse.json({
      success: true,
      count: calendarData.length,
      data: calendarData,
    });
  } catch (error) {
    console.error("Get Calendar Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch calendar data." },
      { status: 500 }
    );
  }
}

// POST: Create a custom calendar event
export async function POST(request) {
  try {
    const { user, error } = await requireAuth(request);
    if (error) return error;

    const body = await request.json();

    const {
      title,
      description,
      startsAt,
      endsAt,
      allDay = false,
    } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, message: "Event title is required." },
        { status: 400 }
      );
    }

    if (!startsAt || isNaN(Date.parse(startsAt))) {
      return NextResponse.json(
        { success: false, message: "A valid start date is required." },
        { status: 400 }
      );
    }

    if (
      endsAt &&
      (isNaN(Date.parse(endsAt)) ||
        new Date(endsAt) < new Date(startsAt))
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid event end date." },
        { status: 400 }
      );
    }

    const event = await prisma.calendarEvent.create({
      data: {
        userId: user.id,
        title: title.trim(),
        description:
          typeof description === "string" ? description.trim() : null,
        startsAt: new Date(startsAt),
        endsAt: endsAt ? new Date(endsAt) : null,
        allDay: Boolean(allDay),
        source: "CUSTOM",
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Calendar event created successfully.",
        data: event,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create Calendar Event Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to create calendar event." },
      { status: 500 }
    );
  }
}
