
"use client";

import { useEffect, useState } from "react";

export default function OrganizerDashboard() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  async function loadOpportunities() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/opportunities?mine=true");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load opportunities.");
      }

      setOpportunities(data.opportunities || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      setLoggingOut(true);

      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Logout failed.");
      }

      window.location.href = "/";
    } catch (err) {
      alert(err.message);
      setLoggingOut(false);
    }
  }

  async function togglePublish(item) {
    try {
      const response = await fetch(`/api/opportunities/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isPublished: !item.isPublished,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update publication status.");
      }

      setOpportunities((previous) =>
        previous.map((opportunity) =>
          opportunity.id === item.id
            ? data.opportunity
            : opportunity
        )
      );
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteOpportunity(item) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${item.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/opportunities/${item.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not delete opportunity.");
      }

      setOpportunities((previous) =>
        previous.filter((opportunity) => opportunity.id !== item.id)
      );
    } catch (err) {
      alert(err.message);
    }
  }

  useEffect(() => {
    loadOpportunities();
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-6xl">

        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Organizer Dashboard
            </h1>
            <p className="mt-2 text-gray-600">
              Create and manage your opportunities.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/organizer/create"
              className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
            >
              + Create Opportunity
            </a>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg border border-red-300 px-5 py-3 font-semibold text-red-600 hover:bg-red-50"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </header>

        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Total Opportunities</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {loading ? "..." : opportunities.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Published Opportunities</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {loading
                ? "..."
                : opportunities.filter((item) => item.isPublished).length}
            </p>
          </div>
        </div>

        <section className="rounded-xl border bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-900">
              My Opportunities
            </h2>

            <button
              onClick={loadOpportunities}
              disabled={loading}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              Refresh
            </button>
          </div>

          {loading && (
            <p className="py-8 text-center text-gray-500">
              Loading opportunities...
            </p>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}

          {!loading && !error && opportunities.length === 0 && (
            <div className="py-12 text-center">
              <p className="text-gray-600">
                You haven't created any opportunities yet.
              </p>
              <a
                href="/organizer/create"
                className="mt-3 inline-block font-semibold text-blue-600 hover:underline"
              >
                Create your first opportunity
              </a>
            </div>
          )}

          {!loading && !error && opportunities.length > 0 && (
            <div className="space-y-4">
              {opportunities.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg border p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {item.organizationName}
                      </p>
                    </div>

                    <span
                      className={`h-fit w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                        item.isPublished
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {item.isPublished ? "Published" : "Unpublished"}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded bg-blue-50 px-3 py-1 text-blue-700">
                      {item.scope.replaceAll("_", " ")}
                    </span>
                    <span className="rounded bg-purple-50 px-3 py-1 text-purple-700">
                      {item.category.replaceAll("_", " ")}
                    </span>
                    <span className="rounded bg-gray-100 px-3 py-1 text-gray-600">
                      {item.isAcademic ? "Academic" : "Non-academic"}
                    </span>
                  </div>

                  <p className="mt-4 line-clamp-2 text-sm text-gray-600">
                    {item.description}
                  </p>

                  <p className="mt-3 text-xs text-gray-400">
                    Created: {new Date(item.createdAt).toLocaleDateString()}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3 border-t pt-4">
                    <a
                      href={`/organizer/edit/${item.id}`}
                      className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Edit
                    </a>

                    <button
                      onClick={() => togglePublish(item)}
                      className="rounded-lg bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-100"
                    >
                      {item.isPublished ? "Unpublish" : "Publish"}
                    </button>

                    <button
                      onClick={() => deleteOpportunity(item)}
                      className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

