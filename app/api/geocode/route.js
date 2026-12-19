
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

const CACHE = new Map();
let lastRequestAt = 0;

export async function GET(request) {
  const { error } = await requireAuth(request);
  if (error) return error;

  const query = request.nextUrl.searchParams.get("q")?.trim();

  if (!query || query.length < 3 || query.length > 150) {
    return NextResponse.json(
      {
        success: false,
        message: "Enter a location between 3 and 150 characters.",
      },
      { status: 400 }
    );
  }

  const cacheKey = query.toLowerCase();
  const cached = CACHE.get(cacheKey);

  if (cached) {
    return NextResponse.json({
      success: true,
      locations: cached,
      cached: true,
    });
  }

  // Respect the public Nominatim service's one-request-per-second policy.
  const elapsed = Date.now() - lastRequestAt;

  if (elapsed < 1100) {
    return NextResponse.json(
      {
        success: false,
        message: "Please wait a moment before searching another location.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": "1",
        },
      }
    );
  }

  try {
    lastRequestAt = Date.now();

    const url = new URL(
      "https://nominatim.openstreetmap.org/search"
    );

    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "5");
    url.searchParams.set("addressdetails", "1");

    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "CampusCompanion/1.0 (university project)",
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Location search service is unavailable.");
    }

    const results = await response.json();

    const locations = results.map((item) => ({
      id: item.place_id,
      name: item.name || item.display_name.split(",")[0],
      address: item.display_name,
      latitude: Number(item.lat),
      longitude: Number(item.lon),
    }));

    CACHE.set(cacheKey, locations);

    return NextResponse.json({
      success: true,
      locations,
      cached: false,
    });
  } catch (error) {
    console.error("Geocoding error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not search for this location. Please try again.",
      },
      { status: 502 }
    );
  }
}
