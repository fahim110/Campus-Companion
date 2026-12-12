
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/auth";

const SCOPES = ["ON_CAMPUS", "OFF_CAMPUS"];

const CATEGORIES = [
  "COMPETITION",
  "SCHOLARSHIP",
  "INTERNSHIP",
  "JOB",
  "WORKSHOP",
  "SEMINAR",
  "CLUB_ACTIVITY",
  "VOLUNTEERING",
  "RESEARCH",
  "OTHER",
];

const opportunityRelations = {
  organizer: {
    select: {
      id: true,
      name: true,
    },
  },
};

function validDate(value) {
  if (value === null || value === undefined || value === "") {
    return true;
  }

  return !Number.isNaN(new Date(value).getTime());
}

// GET: Retrieve published opportunities or an organizer's own listings.
export async function GET(request) {

  const { user, error } = await requireAuth(request);
  if (error) return error;

  const params = request.nextUrl.searchParams;

  const keyword = (params.get("q") ?? "").trim();
  const scope = params.get("scope");
  const category = params.get("category");
  const academic = params.get("isAcademic");
  const mineOnly = params.get("mine") === "true";

  const sort = params.get("sort") || "newest";
  const deadlineFilter = params.get("deadline") || "";  

  const page = Math.max(
    Number.parseInt(params.get("page") ?? "1", 10) || 1,
    1
  );

  const limit = Math.min(
    Math.max(
      Number.parseInt(params.get("limit") ?? "10", 10) || 10,
      1
    ),
    50
  );

  if (scope && !SCOPES.includes(scope)) {
    return NextResponse.json(
      { error: "Invalid opportunity scope." },
      { status: 400 }
    );
  }

  if (category && !CATEGORIES.includes(category)) {
    return NextResponse.json(
      { error: "Invalid opportunity category." },
      { status: 400 }
    );
  }

  if (academic !== null && !["true", "false"].includes(academic)) {
    return NextResponse.json(
      { error: "isAcademic must be true or false." },
      { status: 400 }
    );
  }

  if (mineOnly && !["ORGANIZER", "ADMIN"].includes(user.role)) {
    return NextResponse.json(
      { error: "Only organizers can retrieve their own listings." },
      { status: 403 }
    );
  }
  if (!["newest", "oldest", "deadline"].includes(sort)) {
  return NextResponse.json(
    { success: false, message: "Invalid sort option." },
    { status: 400 }
  );
}

if (!["", "7", "30", "none"].includes(deadlineFilter)) {
  return NextResponse.json(
    { success: false, message: "Invalid deadline filter." },
    { status: 400 }
  );
}

  const conditions = [];

  if (mineOnly && user.role === "ORGANIZER") {
    conditions.push({ organizerId: user.id });
  } else if (!mineOnly) {
    conditions.push({ isPublished: true });
  }

  if (keyword) {
    conditions.push({
      OR: [
        { title: { contains: keyword } },
        { description: { contains: keyword } },
        { organizationName: { contains: keyword } },
      ],
    });
  }

  if (scope) conditions.push({ scope });
  if (category) conditions.push({ category });

  if (academic !== null) {
    conditions.push({ isAcademic: academic === "true" });
  }
  
  if (deadlineFilter === "none") {
  conditions.push({ deadline: null });
}

if (deadlineFilter === "7" || deadlineFilter === "30") {
  const now = new Date();
  const deadlineLimit = new Date();

  deadlineLimit.setDate(
    deadlineLimit.getDate() + Number(deadlineFilter)
  );

  conditions.push({
    deadline: {
      gte: now,
      lte: deadlineLimit,
    },
  });
}

  const where = conditions.length ? { AND: conditions } : {};

  try {
    const [total, opportunities] = await Promise.all([
      prisma.opportunity.count({ where }),

      prisma.opportunity.findMany({
        where,
        include: opportunityRelations,
        orderBy:
  sort === "oldest"
    ? { createdAt: "asc" }
    : sort === "deadline"
      ? [
          { deadline: "asc" },
          { createdAt: "desc" },
        ]
      : { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      success: true,
      page,
      limit,
      total,
      opportunities,
    });
  } catch (error) {
    console.error("Opportunity retrieval error:", error);

    return NextResponse.json(
      { error: "Could not load opportunities." },
      { status: 500 }
    );
  }
}

// POST: Create an opportunity as an approved organizer.
export async function POST(request) {
  const { user, error } = await requireRole(["ORGANIZER"], request);
  if (error) return error;

  try {
    // Verify that the organizer profile is approved.
    const organizerProfile = await prisma.organizerProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        isVerified: true,
      },
    });

    if (!organizerProfile || !organizerProfile.isVerified) {
      return NextResponse.json(
        { error: "Your organizer profile has not been verified." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      title,
      description,
      scope,
      category,
      isAcademic = true,
      organizationName,
      registrationUrl,
      startsAt,
      endsAt,
      deadline,
      locationName,
      address,
      latitude,
      longitude,
    } = body;

    // Required fields.
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof organizationName !== "string" ||
      !organizationName.trim() ||
      typeof registrationUrl !== "string" ||
      !registrationUrl.trim()
    ) {
      return NextResponse.json(
        {
          error:
            "Title, description, organization name, and registration URL are required.",
        },
        { status: 400 }
      );
    }

    // Length validation.
    if (title.trim().length > 191) {
      return NextResponse.json(
        { error: "Title must be 191 characters or fewer." },
        { status: 400 }
      );
    }

    if (description.trim().length > 5000) {
      return NextResponse.json(
        { error: "Description must be 5000 characters or fewer." },
        { status: 400 }
      );
    }

    if (organizationName.trim().length > 191) {
      return NextResponse.json(
        { error: "Organization name is too long." },
        { status: 400 }
      );
    }

    if (registrationUrl.length > 500) {
      return NextResponse.json(
        { error: "Registration URL must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    // Enum validation.
    if (!SCOPES.includes(scope)) {
      return NextResponse.json(
        { error: "Choose a valid opportunity scope." },
        { status: 400 }
      );
    }

    if (!CATEGORIES.includes(category)) {
      return NextResponse.json(
        { error: "Choose a valid opportunity category." },
        { status: 400 }
      );
    }

    if (typeof isAcademic !== "boolean") {
      return NextResponse.json(
        { error: "isAcademic must be true or false." },
        { status: 400 }
      );
    }

    // Registration URL validation.
    let parsedUrl;

    try {
      parsedUrl = new URL(registrationUrl);
    } catch {
      return NextResponse.json(
        { error: "Enter a valid registration URL." },
        { status: 400 }
      );
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return NextResponse.json(
        { error: "Registration URL must use HTTP or HTTPS." },
        { status: 400 }
      );
    }

    // Date validation.
    if (
      !validDate(startsAt) ||
      !validDate(endsAt) ||
      !validDate(deadline)
    ) {
      return NextResponse.json(
        { error: "One or more dates are invalid." },
        { status: 400 }
      );
    }

    if (
      startsAt &&
      endsAt &&
      new Date(endsAt) < new Date(startsAt)
    ) {
      return NextResponse.json(
        { error: "End date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    // Location coordinate validation.
    const hasLatitude = latitude !== null && latitude !== undefined;
    const hasLongitude = longitude !== null && longitude !== undefined;

    if (hasLatitude !== hasLongitude) {
      return NextResponse.json(
        { error: "Latitude and longitude must be provided together." },
        { status: 400 }
      );
    }

    if (
      hasLatitude &&
      (
        typeof latitude !== "number" ||
        typeof longitude !== "number" ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      )
    ) {
      return NextResponse.json(
        { error: "Invalid location coordinates." },
        { status: 400 }
      );
    }

    if (
      locationName !== undefined &&
      locationName !== null &&
      (typeof locationName !== "string" || locationName.trim().length > 191)
    ) {
      return NextResponse.json(
        { error: "Location name must be 191 characters or fewer." },
        { status: 400 }
      );
    }

    if (
      address !== undefined &&
      address !== null &&
      (typeof address !== "string" || address.trim().length > 500)
    ) {
      return NextResponse.json(
        { error: "Address must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    const opportunity = await prisma.opportunity.create({
      data: {
        organizerId: user.id,
        title: title.trim(),
        description: description.trim(),
        scope,
        category,
        isAcademic,
        organizationName: organizationName.trim(),
        registrationUrl: registrationUrl.trim(),
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null,
        deadline: deadline ? new Date(deadline) : null,
        locationName: locationName?.trim() || null,
        address: address?.trim() || null,
        latitude: hasLatitude ? latitude : null,
        longitude: hasLongitude ? longitude : null,
        isPublished: true,
      },
      include: opportunityRelations,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Opportunity created successfully.",
        opportunity,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Opportunity creation error:", error);

    return NextResponse.json(
      { error: "Could not create the opportunity." },
      { status: 500 }
    );
  }
}
