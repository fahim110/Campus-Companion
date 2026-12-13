import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

function calculateDistance(lat1, lon1, lat2, lon2) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return (
    2 *
    earthRadiusKm *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}

export async function GET(request) {
  try {
    const { error } = await requireAuth(request);
    if (error) return error;

    const params = request.nextUrl.searchParams;

    const latitude = Number(params.get("lat"));
    const longitude = Number(params.get("lng"));
    const radiusKm = Number(params.get("radius") || 10);

    const page = Math.max(
      Number.parseInt(params.get("page") || "1", 10) || 1,
      1
    );

    const limit = Math.min(
      Math.max(
        Number.parseInt(params.get("limit") || "10", 10) || 10,
        1
      ),
      50
    );

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid coordinates." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 500) {
      return NextResponse.json(
        { success: false, message: "Radius must be between 1 and 500 km." },
        { status: 400 }
      );
    }

    // Approximate bounding box to reduce the number of locations
    // that need exact distance calculations.
    const latitudeRange = radiusKm / 111.32;
    const longitudeRange =
      radiusKm / (111.32 * Math.max(Math.cos((latitude * Math.PI) / 180), 0.01));

    const candidates = await prisma.opportunity.findMany({
      where: {
        isPublished: true,
        latitude: {
          not: null,
          gte: Math.max(-90, latitude - latitudeRange),
          lte: Math.min(90, latitude + latitudeRange),
        },
        longitude: {
          not: null,
          gte: Math.max(-180, longitude - longitudeRange),
          lte: Math.min(180, longitude + longitudeRange),
        },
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

    const nearbyOpportunities = candidates
      .map((item) => ({
        ...item,
        distanceKm: calculateDistance(
          latitude,
          longitude,
          Number(item.latitude),
          Number(item.longitude)
        ),
      }))
      .filter((item) => item.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const total = nearbyOpportunities.length;
    const startIndex = (page - 1) * limit;

    const opportunities = nearbyOpportunities
      .slice(startIndex, startIndex + limit)
      .map((item) => ({
        ...item,
        distanceKm: Number(item.distanceKm.toFixed(2)),
      }));

    return NextResponse.json({
      success: true,
      page,
      limit,
      total,
      opportunities,
    });
  } catch (error) {
    console.error("Nearby opportunities error:", error);

    return NextResponse.json(
      { success: false, message: "Could not find nearby opportunities." },
      { status: 500 }
    );
  }
}