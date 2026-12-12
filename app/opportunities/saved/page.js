"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function SavedOpportunitiesPage() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadSavedOpportunities() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/opportunities/saved");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load saved opportunities.");
      }

      setOpportunities(data.opportunities || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function removeSavedOpportunity(id) {
    try {
      const response = await fetch(`/api/opportunities/${id}/save`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not remove saved opportunity.");
      }

      setOpportunities((current) =>
        current.filter((item) => item.id !== id)
      );
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadSavedOpportunities();
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Saved Opportunities
            </h1>
            <p className="mt-2 text-gray-600">
              Opportunities you have saved for later.
            </p>
          </div>

          <Link
            href="/opportunities"
            className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            Discover Opportunities
          </Link>
        </div>

        {loading && (
          <p className="py-10 text-center text-gray-500">
            Loading saved opportunities...
          </p>
        )}

        {error && (
          <p className="mb-5 rounded-lg bg-red-100 p-3 text-red-700">
            {error}
          </p>
        )}

        {!loading && !error && opportunities.length === 0 && (
          <div className="rounded-xl border bg-white p-10 text-center">
            <h2 className="text-xl font-semibold text-gray-800">
              No saved opportunities yet
            </h2>
            <p className="mt-2 text-gray-600">
              Save opportunities from the discovery page to find them here.
            </p>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {opportunities.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border bg-white p-5 shadow-sm"
            >
              <h2 className="text-xl font-semibold text-gray-900">
                {item.title}
              </h2>

              <p className="mt-2 text-sm text-gray-600">
                {item.organizationName}
              </p>

              <p className="mt-3 line-clamp-3 text-gray-700">
                {item.description}
              </p>

              <p className="mt-3 text-sm text-gray-500">
                {item.category.replaceAll("_", " ")}
              </p>

              {item.deadline && (
                <p className="mt-2 text-sm text-gray-600">
                  Deadline: {new Date(item.deadline).toLocaleDateString()}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href={`/opportunities/${item.id}`}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  View Details
                </Link>

                <button
                  onClick={() => removeSavedOpportunity(item.id)}
                  className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}