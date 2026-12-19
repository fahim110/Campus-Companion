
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

const relations = {
  organizer: {
    select: {
      id: true,
      name: true,
    },
  },
};

const has = (object, key) =>
  Object.prototype.hasOwnProperty.call(object, key);

function validOptionalDate(value) {
  if (value === null || value === "") return true;
  return (
    typeof value === "string" &&
    !Number.isNaN(new Date(value).getTime())
  );
}

function validCoordinates(latitude, longitude) {
  if (latitude === null && longitude === null) return true;

  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

async function authorizeOpportunity(request, params) {
  const { user, error } = await requireRole(["ORGANIZER"], request);

  if (error) {
    return { response: error };
  }

  const profile = await prisma.organizerProfile.findUnique({
    where: { userId: user.id },
    select: { isVerified: true },
  });

  if (!profile?.isVerified) {
    return {
      response: NextResponse.json(
        { error: "Your organizer profile is not verified." },
        { status: 403 }
      ),
    };
  }

  const { id: rawId } = await params;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    return {
      response: NextResponse.json(
        { error: "Invalid opportunity ID." },
        { status: 400 }
      ),
    };
  }

  const opportunity = await prisma.opportunity.findFirst({
    where: {
      id,
      organizerId: user.id,
    },
    include: relations,
  });

  if (!opportunity) {
    return {
      response: NextResponse.json(
        { error: "Opportunity not found." },
        { status: 404 }
      ),
    };
  }

  return { user, opportunity };
}

// GET: Retrieve one of the organizer's own opportunities.

export async function GET(request, { params }) {
  try {
    const { user, error } = await requireAuth(request);

    if (error) return error;

    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid opportunity ID." },
        { status: 400 }
      );
    }

    const opportunity = await prisma.opportunity.findFirst({
      where: {
        id,
        OR: [
          { isPublished: true },
          { organizerId: user.id },
        ],
      },
      include: {
        organizer: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!opportunity) {
      return NextResponse.json(
        { success: false, message: "Opportunity not found." },
        { status: 404 }
      );
    }

    // Record a view only when a student opens an opportunity.
if (user.role === "STUDENT" && opportunity.isPublished) {
  await prisma.opportunityEngagement.create({
    data: {
      opportunityId: opportunity.id,
      userId: user.id,
      type: "VIEW",
    },
  });
}

    return NextResponse.json(
      {
        success: true,
        opportunity,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get opportunity error:", error);

    return NextResponse.json(
      { success: false, message: "Could not retrieve opportunity." },
      { status: 500 }
    );
  }
}


// PATCH: Update an opportunity or its publication status.
export async function PATCH(request, { params }) {
  try {
    const result = await authorizeOpportunity(request, params);

    if (result.response) return result.response;

    const existing = result.opportunity;
    const body = await request.json();
    const data = {};

    if (Object.keys(body).length === 0) {
      return NextResponse.json(
        { error: "No update information provided." },
        { status: 400 }
      );
    }

    // Text fields.
    const textFields = {
      title: 191,
      description: 5000,
      organizationName: 191,
    };

    for (const [field, maxLength] of Object.entries(textFields)) {
      if (has(body, field)) {
        if (
          typeof body[field] !== "string" ||
          !body[field].trim() ||
          body[field].trim().length > maxLength
        ) {
          return NextResponse.json(
            { error: `Invalid ${field}.` },
            { status: 400 }
          );
        }

        data[field] = body[field].trim();
      }
    }

    // Registration URL.
    if (has(body, "registrationUrl")) {
      if (
        typeof body.registrationUrl !== "string" ||
        !body.registrationUrl.trim() ||
        body.registrationUrl.length > 500
      ) {
        return NextResponse.json(
          { error: "Invalid registration URL." },
          { status: 400 }
        );
      }

      try {
        const url = new URL(body.registrationUrl.trim());

        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid protocol");
        }
      } catch {
        return NextResponse.json(
          { error: "Enter a valid HTTP or HTTPS registration URL." },
          { status: 400 }
        );
      }

      data.registrationUrl = body.registrationUrl.trim();
    }

    // Enum fields.
    if (has(body, "scope")) {
      if (!SCOPES.includes(body.scope)) {
        return NextResponse.json(
          { error: "Invalid opportunity scope." },
          { status: 400 }
        );
      }

      data.scope = body.scope;
    }

    if (has(body, "category")) {
      if (!CATEGORIES.includes(body.category)) {
        return NextResponse.json(
          { error: "Invalid opportunity category." },
          { status: 400 }
        );
      }

      data.category = body.category;
    }

    // Boolean fields.
    for (const field of ["isAcademic", "isPublished"]) {
      if (has(body, field)) {
        if (typeof body[field] !== "boolean") {
          return NextResponse.json(
            { error: `${field} must be true or false.` },
            { status: 400 }
          );
        }

        data[field] = body[field];
      }
    }

    // Optional location text fields.
    for (const [field, maxLength] of [
      ["locationName", 191],
      ["address", 500],
    ]) {
      if (has(body, field)) {
        if (
          body[field] !== null &&
          (typeof body[field] !== "string" ||
            body[field].trim().length > maxLength)
        ) {
          return NextResponse.json(
            { error: `Invalid ${field}.` },
            { status: 400 }
          );
        }

        data[field] =
          typeof body[field] === "string"
            ? body[field].trim() || null
            : null;
      }
    }

    // Optional dates.
    for (const field of ["startsAt", "endsAt", "deadline"]) {
      if (has(body, field)) {
        if (!validOptionalDate(body[field])) {
          return NextResponse.json(
            { error: `Invalid ${field} date.` },
            { status: 400 }
          );
        }

        data[field] =
          body[field] === null || body[field] === ""
            ? null
            : new Date(body[field]);
      }
    }

    const startsAt = has(data, "startsAt")
      ? data.startsAt
      : existing.startsAt;

    const endsAt = has(data, "endsAt")
      ? data.endsAt
      : existing.endsAt;

    if (startsAt && endsAt && endsAt < startsAt) {
      return NextResponse.json(
        { error: "End date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    // Coordinates: both must be provided together.
    if (has(body, "latitude") || has(body, "longitude")) {
      const latitude = has(body, "latitude")
        ? body.latitude
        : existing.latitude;

      const longitude = has(body, "longitude")
        ? body.longitude
        : existing.longitude;

      if (
        (latitude === null) !== (longitude === null) ||
        !validCoordinates(latitude, longitude)
      ) {
        return NextResponse.json(
          { error: "Provide valid latitude and longitude together." },
          { status: 400 }
        );
      }

      data.latitude = latitude;
      data.longitude = longitude;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update." },
        { status: 400 }
      );
    }

    const updated = await prisma.opportunity.update({
      where: { id: existing.id },
      data,
      include: relations,
    });

    return NextResponse.json({
      success: true,
      message: "Opportunity updated successfully.",
      opportunity: updated,
    });
  } catch (error) {
    console.error("Opportunity update error:", error);

    return NextResponse.json(
      { error: "Could not update opportunity." },
      { status: 500 }
    );
  }
}

// DELETE: Delete an organizer's own opportunity.
export async function DELETE(request, { params }) {
  try {
    const result = await authorizeOpportunity(request, params);

    if (result.response) return result.response;

    await prisma.opportunity.delete({
      where: { id: result.opportunity.id },
    });

    return NextResponse.json({
      success: true,
      message: "Opportunity deleted successfully.",
    });
  } catch (error) {
    console.error("Opportunity deletion error:", error);

    return NextResponse.json(
      { error: "Could not delete opportunity." },
      { status: 500 }
    );
  }
}
