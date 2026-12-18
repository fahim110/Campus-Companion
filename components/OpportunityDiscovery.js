
"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

import SaveOpportunityButton from "@/components/SaveOpportunityButton";
import NearbyOpportunities from "@/components/NearbyOpportunities";

const OpportunityMap = dynamic(
  () => import("@/components/OpportunityMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[450px] items-center justify-center rounded-xl border bg-gray-100 text-gray-500">
        Loading map...
      </div>
    ),
  }
);

const CATEGORIES = [
  ["", "All Categories"],
  ["COMPETITION", "Competition"],
  ["SCHOLARSHIP", "Scholarship"],
  ["INTERNSHIP", "Internship"],
  ["JOB", "Job"],
  ["WORKSHOP", "Workshop"],
  ["SEMINAR", "Seminar"],
  ["CLUB_ACTIVITY", "Club Activity"],
  ["VOLUNTEERING", "Volunteering"],
  ["RESEARCH", "Research"],
  ["OTHER", "Other"],
];

export default function OpportunityDiscovery() {
  const [opportunities, setOpportunities] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [scope, setScope] = useState("");
  const [category, setCategory] = useState("");
  const [academic, setAcademic] = useState("");

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 9;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [sort, setSort] = useState("newest");
  const [deadlineFilter, setDeadlineFilter] = useState("");

  const [locationQuery, setLocationQuery] = useState("");
  const [locations, setLocations] = useState([]);
  const [mapCenter, setMapCenter] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [currentLocationLoading, setCurrentLocationLoading] = useState(true);
  const [currentLocationError, setCurrentLocationError] = useState("");
  const [showMap, setShowMap] = useState(true);

  // Detect the student's current location
  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setCurrentLocationError(
        "Your browser does not support location detection."
      );
      setCurrentLocationLoading(false);
      return;
    }

    setCurrentLocationLoading(true);
    setCurrentLocationError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setMapCenter([
          position.coords.latitude,
          position.coords.longitude,
        ]);

        setCurrentLocationLoading(false);
        setCurrentLocationError("");
      },
      (error) => {
        let message = "Unable to access your current location.";

        if (error.code === 1) {
          message =
            "Location permission denied. Please allow location access or search manually.";
        } else if (error.code === 2) {
          message =
            "Your current location is unavailable. Please try again or search manually.";
        } else if (error.code === 3) {
          message =
            "Location request timed out. Please try again.";
        }

        setCurrentLocationError(message);
        setCurrentLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  // Request location permission when the component opens
  useEffect(() => {
    getCurrentLocation();
  }, [getCurrentLocation]);

  const loadOpportunities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });

      params.set("sort", sort);

      if (deadlineFilter) {
        params.set("deadline", deadlineFilter);
      }

      if (keyword.trim()) params.set("q", keyword.trim());
      if (scope) params.set("scope", scope);
      if (category) params.set("category", category);
      if (academic !== "") params.set("isAcademic", academic);

      const response = await fetch(
        `/api/opportunities?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || "Could not load opportunities."
        );
      }

      setOpportunities(data.opportunities || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [
    keyword,
    scope,
    category,
    academic,
    sort,
    deadlineFilter,
    page,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOpportunities();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadOpportunities]);

  function resetFilters() {
    setKeyword("");
    setScope("");
    setCategory("");
    setAcademic("");
    setSort("newest");
    setDeadlineFilter("");
    setPage(1);
  }

  async function searchLocation(e) {
    e.preventDefault();

    if (locationQuery.trim().length < 3) {
      setLocationError("Enter at least 3 characters.");
      return;
    }

    try {
      setLocationLoading(true);
      setLocationError("");
      setLocations([]);

      const response = await fetch(
        `/api/geocode?q=${encodeURIComponent(locationQuery.trim())}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Location search failed."
        );
      }

      setLocations(data.locations || []);

      if (!data.locations?.length) {
        setLocationError("No matching locations found.");
      }
    } catch (err) {
      setLocationError(err.message);
    } finally {
      setLocationLoading(false);
    }
  }

  function selectLocation(location) {
    setMapCenter([
      location.latitude,
      location.longitude,
    ]);

    setLocations([]);
    setLocationError("");
    setCurrentLocationError("");
  }

  function changeFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <section className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-7xl">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              Discover Opportunities
            </h1>

            <p className="mt-2 text-gray-600">
              Find opportunities that match your interests.
            </p>
          </div>

          {/* My Saved Opportunities link */}
          <Link
            href="/opportunities/saved"
            className="rounded-lg border px-4 py-2 font-medium text-gray-700 hover:bg-gray-50"
          >
            My Saved Opportunities
          </Link>
        </div>

        {/* Search and filters */}
        <section className="mb-8 rounded-xl border bg-white p-5 shadow-sm">
          <div className="mb-5">
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Search opportunities
            </label>

            <input
              type="search"
              value={keyword}
              onChange={(e) => changeFilter(setKeyword, e.target.value)}
              placeholder="Search by title, description or organization..."
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Scope
              </label>

              <select
                value={scope}
                onChange={(e) => changeFilter(setScope, e.target.value)}
                className={inputClass}
              >
                <option value="">All Scopes</option>
                <option value="ON_CAMPUS">On Campus</option>
                <option value="OFF_CAMPUS">Off Campus</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Category
              </label>

              <select
                value={category}
                onChange={(e) => changeFilter(setCategory, e.target.value)}
                className={inputClass}
              >
                {CATEGORIES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Opportunity Type
              </label>

              <select
                value={academic}
                onChange={(e) => changeFilter(setAcademic, e.target.value)}
                className={inputClass}
              >
                <option value="">Academic and Non-academic</option>
                <option value="true">Academic</option>
                <option value="false">Non-academic</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Sort By
              </label>

              <select
                value={sort}
                onChange={(e) => changeFilter(setSort, e.target.value)}
                className={inputClass}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="deadline">Deadline: Soonest First</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Registration Deadline
              </label>

              <select
                value={deadlineFilter}
                onChange={(e) =>
                  changeFilter(setDeadlineFilter, e.target.value)
                }
                className={inputClass}
              >
                <option value="">Any Deadline</option>
                <option value="7">Within 7 Days</option>
                <option value="30">Within 30 Days</option>
                <option value="none">No Deadline Specified</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 text-sm font-semibold text-blue-600 hover:underline"
          >
            Clear all filters
          </button>
        </section>

        {/* Location Search and Map */}
        <section className="mb-8 rounded-xl border bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                Explore Opportunities on Map
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Find opportunities around your current location or search for another place.
              </p>

              {/* Current location status */}
              <div className="mt-3">
                {currentLocationLoading && (
                  <p className="text-sm text-blue-600">
                    Detecting your current location...
                  </p>
                )}

                {currentLocationError && (
                  <p className="text-sm text-red-600">
                    {currentLocationError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={getCurrentLocation}
                  disabled={currentLocationLoading}
                  className="mt-2 rounded-lg border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                >
                  {currentLocationLoading
                    ? "Detecting Location..."
                    : "Use My Current Location"}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMap((previous) => !previous)}
              className="rounded-lg border px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              {showMap ? "Hide Map" : "Show Map"}
            </button>
          </div>

          {/* Manual location search */}
          <form
            onSubmit={searchLocation}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="search"
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Search a location, e.g. BRAC University, Dhaka"
              className={inputClass}
            />

            <button
              type="submit"
              disabled={locationLoading}
              className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {locationLoading ? "Searching..." : "Search Location"}
            </button>
          </form>

          {locationError && (
            <p className="mt-3 text-sm text-red-600">
              {locationError}
            </p>
          )}

          {/* Location search results */}
          {locations.length > 0 && (
            <div className="mt-4 divide-y rounded-lg border">
              {locations.map((location) => (
                <button
                  type="button"
                  key={location.id}
                  onClick={() => selectLocation(location)}
                  className="block w-full p-3 text-left hover:bg-gray-50"
                >
                  <p className="font-semibold text-gray-800">
                    {location.name}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {location.address}
                  </p>
                </button>
              ))}
            </div>
          )}

          {/* Map */}
          {showMap && (
            <div className="mt-5">
              {mapCenter ? (
                <OpportunityMap
                  opportunities={opportunities}
                  center={mapCenter}
                />
              ) : (
                <div className="flex h-[450px] items-center justify-center rounded-xl border bg-gray-100 p-6 text-center text-gray-500">
                  Allow location access or search for a location to view the map.
                </div>
              )}

              <p className="mt-2 text-xs text-gray-500">
                Map data © OpenStreetMap contributors.
                Markers represent opportunities with saved coordinates.
              </p>
            </div>
          )}

          {/* Nearby Opportunities */}
          {mapCenter && (
            <NearbyOpportunities center={mapCenter} />
          )}
        </section>

        {/* Opportunity results */}
        <section>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">
              Available Opportunities
            </h2>

            <span className="text-sm text-gray-500">
              {loading ? "Loading..." : `${total} results`}
            </span>
          </div>

          {loading && (
            <div className="rounded-xl border bg-white py-16 text-center text-gray-500">
              Loading opportunities...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-lg bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}

          {!loading && !error && opportunities.length === 0 && (
            <div className="rounded-xl border bg-white py-16 text-center">
              <h3 className="text-lg font-semibold text-gray-800">
                No opportunities found
              </h3>

              <p className="mt-2 text-sm text-gray-500">
                Try changing your search or filters.
              </p>
            </div>
          )}

          {!loading && !error && opportunities.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {opportunities.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col rounded-xl border bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="mb-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {item.scope.replaceAll("_", " ")}
                    </span>

                    <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                      {item.category.replaceAll("_", " ")}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-gray-900">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm text-gray-500">
                    {item.organizationName}
                  </p>

                  <p className="mt-4 line-clamp-3 flex-1 text-sm leading-6 text-gray-600">
                    {item.description}
                  </p>

                  <div className="mt-4 space-y-2 text-xs text-gray-500">
                    <p>
                      {item.isAcademic
                        ? "Academic opportunity"
                        : "Non-academic opportunity"}
                    </p>

                    {item.deadline && (
                      <p>
                        Deadline:{" "}
                        {new Date(item.deadline).toLocaleDateString()}
                      </p>
                    )}

                    {item.locationName && (
                      <p>Location: {item.locationName}</p>
                    )}
                  </div>

                  <a
                    href={`/opportunities/${item.id}`}
                    className="mt-5 block rounded-lg bg-blue-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    View Details
                  </a>

                  <SaveOpportunityButton opportunityId={item.id} />
                </article>
              ))}
            </div>
          )}

          {/* Pagination */}
          {!loading && !error && total > 0 && (
            <div className="mt-8 flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((previous) => previous - 1)}
                className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-sm text-gray-600">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((previous) => previous + 1)}
                className="rounded-lg border bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
