"use client";

import { useState } from "react";
import Link from "next/link";

export default function NearbyOpportunities({ center }) {
  const [radius, setRadius] = useState("10");
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function findNearby() {
    if (
      !Array.isArray(center) ||
      !Number.isFinite(Number(center[0])) ||
      !Number.isFinite(Number(center[1]))
    ) {
      setError("Please select a valid location first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSearched(true);

      const params = new URLSearchParams({
        lat: String(center[0]),
        lng: String(center[1]),
        radius,
      });

      const response = await fetch(
        `/api/opportunities/nearby?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Nearby search failed.");
      }

      setOpportunities(data.opportunities || []);
    } catch (err) {
      setError(err.message);
      setOpportunities([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-6 rounded-xl border bg-white p-5">
      <h2 className="text-xl font-bold text-gray-900">
        Find Opportunities Nearby
      </h2>

      <p className="mt-1 text-sm text-gray-600">
        Search for opportunities around the location selected on the map.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Search radius
          </label>

          <select
            value={radius}
            onChange={(e) => setRadius(e.target.value)}
            className="rounded-lg border px-3 py-2"
          >
            <option value="5">5 km</option>
            <option value="10">10 km</option>
            <option value="25">25 km</option>
            <option value="50">50 km</option>
            <option value="100">100 km</option>
          </select>
        </div>

        <button
          type="button"
          onClick={findNearby}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Searching..." : "Find Nearby"}
        </button>
      </div>

      {error && (
        <p className="mt-4 text-sm text-red-600">{error}</p>
      )}

      {searched && !loading && !error && opportunities.length === 0 && (
        <p className="mt-4 text-sm text-gray-600">
          No opportunities found within this radius.
        </p>
      )}

      {opportunities.length > 0 && (
        <div className="mt-5 space-y-3">
          <h3 className="font-semibold text-gray-800">
            Nearby results ({opportunities.length})
          </h3>

          {opportunities.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold text-gray-900">
                    {item.title}
                  </h4>

                  <p className="mt-1 text-sm text-gray-600">
                    {item.organizationName}
                  </p>

                  <p className="mt-1 text-sm text-gray-500">
                    {item.locationName || item.address || "Location not specified"}
                  </p>
                </div>

                <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
                  {item.distanceKm} km away
                </span>
              </div>

              <Link
                href={`/opportunities/${item.id}`}
                className="mt-3 inline-block text-sm font-semibold text-blue-600 hover:underline"
              >
                View Details
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}