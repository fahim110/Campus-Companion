
"use client";

import PeerNavbar from "@/components/PeerNavbar";
import { useEffect, useState } from "react";

const CATEGORIES = [
  { value: "", label: "All Categories" },
  { value: "ACADEMIC", label: "Academic" },
  { value: "EXTRACURRICULAR", label: "Extracurricular" },
  { value: "PROFESSIONAL", label: "Professional" },
];

export default function PublicPortfolioPage() {
  const [achievements, setAchievements] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPublicAchievements() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();

        if (categoryFilter) {
          params.set("category", categoryFilter);
        }

        const response = await fetch(
          `/api/achievements/public?${params.toString()}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load public achievements."
          );
        }

        setAchievements(result.data || []);
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    loadPublicAchievements();
  }, [categoryFilter]);

  function formatDate(date) {
    if (!date) return "Date unavailable";

    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  function getCategoryLabel(category) {
    return CATEGORIES.find((item) => item.value === category)?.label || category;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PeerNavbar />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-blue-600">
            Campus Companion
          </p>

          <h1 className="text-3xl font-bold text-gray-900 sm:text-4xl">
            Public Achievement Portfolio
          </h1>

          <p className="mt-3 max-w-2xl text-gray-600">
            Explore academic, extracurricular, and professional achievements
            shared publicly by other students.
          </p>
        </div>

        {/* Summary */}
        <div className="mb-8 rounded-xl border border-blue-100 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-2xl">
              🏆
            </div>

            <div>
              <p className="text-2xl font-bold text-gray-900">
                {achievements.length}
              </p>
              <p className="text-sm text-gray-500">
                Public achievements found
              </p>
            </div>
          </div>
        </div>

        {/* Category Filter */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xl font-bold text-gray-900">
            Student Achievements
          </h2>

          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-xl border border-gray-200 bg-white py-16 text-center">
            <p className="text-gray-600">
              Loading public achievements...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="font-medium text-red-700">{error}</p>
            <button
              onClick={() => setCategoryFilter((value) => value)}
              className="mt-3 text-sm font-semibold text-red-700 underline"
            >
              Please refresh the page
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && achievements.length === 0 && (
          <div className="rounded-xl border border-gray-200 bg-white px-6 py-16 text-center shadow-sm">
            <div className="mb-4 text-5xl">🏅</div>

            <h3 className="text-xl font-bold text-gray-900">
              No public achievements found
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              There are no publicly shared achievements in this category yet.
              Students can share their achievements by selecting Public
              visibility in their portfolio.
            </p>
          </div>
        )}

        {/* Achievement Cards */}
        {!loading && !error && achievements.length > 0 && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {achievements.map((achievement) => (
              <article
                key={achievement.id}
                className="flex flex-col rounded-xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
              >
                {/* Student Information */}
                <div className="mb-5 flex items-center gap-3">
                  {achievement.user?.avatarUrl ? (
                    <img
                      src={achievement.user.avatarUrl}
                      alt={achievement.user.name}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                      {achievement.user?.name?.charAt(0)?.toUpperCase() || "S"}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900">
                      {achievement.user?.name || "Student"}
                    </p>
                    <p className="text-xs text-gray-500">
                      {achievement.user?.department || "Department not specified"}
                    </p>
                  </div>

                  <span className="ml-auto shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
                    🌐 Public
                  </span>
                </div>

                {/* Achievement Details */}
                <div className="flex-1">
                  <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {getCategoryLabel(achievement.category)}
                  </span>

                  <h3 className="mt-3 text-lg font-bold text-gray-900">
                    {achievement.title}
                  </h3>

                  {achievement.description && (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                      {achievement.description}
                    </p>
                  )}

                  <p className="mt-4 text-sm text-gray-500">
                    <span className="font-medium text-gray-700">
                      Achievement Date:
                    </span>{" "}
                    {formatDate(achievement.achievedOn)}
                  </p>
                </div>

                {/* Evidence Link */}
                {achievement.evidenceUrl && (
                  <div className="mt-5 border-t border-gray-100 pt-4">
                    <a
                      href={achievement.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      View Certificate / Evidence ↗
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="mt-10 border-t border-gray-200 pt-5 text-center text-sm text-gray-500">
          Only achievements marked Public by their owners are displayed here.
        </div>
      </main>
    </div>
  );
}
