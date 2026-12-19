
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { NextResponse } from "next/server";

const PROFILE_TEXT_FIELDS = [
  "subjects",
  "courses",
  "expertise",
  "experience",
  "availability",
  "universityName",
  "major",
  "contactNumber",
  "introduction",
  "languages",
];

const STUDY_YEARS = [
  "FRESHMAN",
  "SOPHOMORE",
  "JUNIOR",
  "SENIOR",
  "GRADUATE",
  "OTHER",
];

function normalizeProfileData(body) {
  const data = {};

  for (const field of PROFILE_TEXT_FIELDS) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string") {
        throw new Error(`${field} must be a string.`);
      }

      data[field] = body[field].trim() || null;
    }
  }

  if (body.yearOfStudy !== undefined) {
    if (
      body.yearOfStudy !== null &&
      !STUDY_YEARS.includes(body.yearOfStudy)
    ) {
      throw new Error("Invalid year of study.");
    }

    data.yearOfStudy = body.yearOfStudy;
  }

  for (const field of [
    "offersOnline",
    "offersInPerson",
    "emailNotifications",
  ]) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "boolean") {
        throw new Error(`${field} must be a boolean.`);
      }

      data[field] = body[field];
    }
  }

  return data;
}

// CREATE TUTOR PROFILE AS DRAFT
export async function POST(req) {
  try {
    const { user, error } = await requireAuth(req);

    if (error) return error;

    const body = await req.json();

    const existingProfile = await prisma.tutorProfile.findUnique({
      where: { userId: user.id },
    });

    if (existingProfile) {
      return NextResponse.json(
        { error: "You already have a tutor profile." },
        { status: 409 }
      );
    }

    let profileData;

    try {
      profileData = normalizeProfileData(body);
    } catch (validationError) {
      return NextResponse.json(
        { error: validationError.message },
        { status: 400 }
      );
    }

    const tutor = await prisma.tutorProfile.create({
      data: {
        userId: user.id,
        ...profileData,
        status: "DRAFT",
        publishedAt: null,
      },
    });

    return NextResponse.json(
      {
        message: "Tutor profile saved as draft.",
        tutor,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create tutor profile error:", error);

    return NextResponse.json(
      { error: "Something went wrong while creating the tutor profile." },
      { status: 500 }
    );
  }
}

// GET PUBLISHED TUTORS
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search")?.trim();
    const subject = searchParams.get("subject")?.trim();
    const course = searchParams.get("course")?.trim();
    const availability = searchParams.get("availability")?.trim();
    const meetingFormat = searchParams.get("meetingFormat")?.trim();

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") || "1", 10) || 1
    );

    const limit = Math.min(
      24,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") || "12", 10) || 12
      )
    );

    if (
      meetingFormat &&
      !["ONLINE", "IN_PERSON"].includes(meetingFormat)
    ) {
      return NextResponse.json(
        { error: "Invalid meeting format." },
        { status: 400 }
      );
    }

    const where = {
      status: "PUBLISHED",

      ...(subject && {
        subjects: { contains: subject },
      }),

      ...(course && {
        courses: { contains: course },
      }),

      ...(availability && {
        availability: { contains: availability },
      }),

      ...(meetingFormat === "ONLINE" && {
        offersOnline: true,
      }),

      ...(meetingFormat === "IN_PERSON" && {
        offersInPerson: true,
      }),

      ...(search && {
        OR: [
          { subjects: { contains: search } },
          { courses: { contains: search } },
          { expertise: { contains: search } },
          { introduction: { contains: search } },
          { major: { contains: search } },
          { universityName: { contains: search } },
          { user: { name: { contains: search } } },
        ],
      }),
    };

    const [tutors, total] = await prisma.$transaction([
      prisma.tutorProfile.findMany({
        where,
        select: {
          id: true,
          subjects: true,
          courses: true,
          expertise: true,
          experience: true,
          availability: true,
          universityName: true,
          major: true,
          yearOfStudy: true,
          introduction: true,
          languages: true,
          offersOnline: true,
          offersInPerson: true,
          publishedAt: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              avatarUrl: true,
              department: true,
            },
          },
        },
        orderBy: {
          publishedAt: "desc",
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      prisma.tutorProfile.count({ where }),
    ]);

    // Get rating and completed session statistics
    const tutorIds = tutors.map((tutor) => tutor.id);

    const [ratingStats, sessionStats] = await Promise.all([
      prisma.tutorRating.groupBy({
        by: ["tutorId"],
        where: {
          tutorId: { in: tutorIds },
        },
        _avg: {
          rating: true,
        },
        _count: {
          id: true,
        },
      }),

      prisma.tutoringRequest.groupBy({
        by: ["tutorId"],
        where: {
          tutorId: { in: tutorIds },
          status: "COMPLETED",
        },
        _count: {
          id: true,
        },
      }),
    ]);

    // Map statistics to each tutor
    const tutorsWithStats = tutors.map((tutor) => {
      const rating = ratingStats.find(
        (item) => item.tutorId === tutor.id
      );

      const sessions = sessionStats.find(
        (item) => item.tutorId === tutor.id
      );

      return {
        ...tutor,
        user: {
          ...tutor.user,
          avatarUrl: tutor.user.avatarUrl?.startsWith("/api/profile/photo")
            ? `/api/profile/photo?userId=${tutor.user.id}&v=${encodeURIComponent(tutor.user.avatarUrl.split("v=")[1] || "")}`
            : tutor.user.avatarUrl,
        },
        averageRating: rating?._avg.rating
          ? Number(rating._avg.rating.toFixed(1))
          : 0,
        totalReviews: rating?._count.id || 0,
        totalSessions: sessions?._count.id || 0,
      };
    });

    return NextResponse.json({
      tutors: tutorsWithStats,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get tutors error:", error);

    return NextResponse.json(
      { error: "Something went wrong while retrieving tutors." },
      { status: 500 }
    );
  }
}
