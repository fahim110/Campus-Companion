

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const APPLICATION_STATUSES = [
  { value: "SAVED", label: "Saved" },
  { value: "APPLIED", label: "Applied" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "INTERVIEW", label: "Interview" },
  { value: "OFFERED", label: "Offered" },
  { value: "REJECTED", label: "Rejected" },
  { value: "WITHDRAWN", label: "Withdrawn" },
];

export default function SavedOpportunities() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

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

  function updateLocalField(id, field, value) {
    setOpportunities((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  }

  async function updateApplicationTracking(item) {
    try {
      setSavingId(item.id);
      setError("");

      const response = await fetch(`/api/opportunities/${item.id}/save`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: item.status || "SAVED",
          notes: item.notes || "",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Could not update application tracking."
        );
      }

      setOpportunities((current) =>
        current.map((opportunity) =>
          opportunity.id === item.id
            ? {
                ...opportunity,
                ...data.savedOpportunity,
              }
            : opportunity
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  async function removeSavedOpportunity(id) {
    try {
      setRemovingId(id);
      setError("");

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
    } finally {
      setRemovingId(null);
    }
  }

  useEffect(() => {
    loadSavedOpportunities();
  }, []);

  return (
    <section className="bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Saved Opportunities
          </h1>
          <p className="mt-2 text-gray-600">
            Manage your saved opportunities and track your applications.
          </p>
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

        {!loading && opportunities.length === 0 && !error && (
          <div className="rounded-xl border bg-white p-10 text-center">
            <h2 className="text-xl font-semibold text-gray-800">
              No saved opportunities yet
            </h2>
            <p className="mt-2 text-gray-600">
              Save opportunities from Discover Opportunities to find them here.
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

              <div className="mt-5 border-t pt-4">
                <h3 className="mb-3 font-semibold text-gray-900">
                  Application Tracking
                </h3>

                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Application Status
                </label>

                <select
                  value={item.status || "SAVED"}
                  onChange={(e) =>
                    updateLocalField(item.id, "status", e.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  {APPLICATION_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>

                <label className="mb-2 mt-4 block text-sm font-medium text-gray-700">
                  Personal Notes
                </label>

                <textarea
                  value={item.notes || ""}
                  onChange={(e) =>
                    updateLocalField(item.id, "notes", e.target.value)
                  }
                  placeholder="Add application details, interview dates, reminders..."
                  rows={3}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />

                {item.appliedAt && (
                  <p className="mt-2 text-xs text-gray-500">
                    First applied:{" "}
                    {new Date(item.appliedAt).toLocaleDateString()}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => updateApplicationTracking(item)}
                  disabled={savingId === item.id}
                  className="mt-3 w-full rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingId === item.id ? "Saving..." : "Save Changes"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href={`/opportunities/${item.id}`}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                >
                  View Details
                </Link>

                <button
                  type="button"
                  onClick={() => removeSavedOpportunity(item.id)}
                  disabled={removingId === item.id}
                  className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {removingId === item.id ? "Removing..." : "Remove"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
