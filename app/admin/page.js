


"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminDashboard() {
  const router = useRouter();

  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [notice, setNotice] = useState("");

  async function loadOrganizers() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/organizers");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Failed to load organizer applications."
        );
      }

      setOrganizers(result.organizers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrganizers();
  }, []);

  async function handleDecision(id, action) {
    const actionText = action === "APPROVE" ? "approve" : "reject";

    if (
      !window.confirm(
        `Are you sure you want to ${actionText} this organizer?`
      )
    ) {
      return;
    }

    try {
      setProcessingId(id);
      setError("");
      setNotice("");

      const response = await fetch(`/api/admin/organizers/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || `Failed to ${actionText} organizer.`
        );
      }

      setNotice(
        action === "APPROVE"
          ? "Organizer approved successfully."
          : "Organizer rejected successfully."
      );

      await loadOrganizers();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  }

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      window.location.href = "/";
    } catch (err) {
      setError(err.message);
    }
  }

  // Hide rejected organizers whose accounts have been deactivated.
  const unverifiedOrganizers = organizers.filter(
    (organizer) =>
      !organizer.isVerified &&
      organizer.user?.isActive !== false
  );

  const verifiedOrganizers = organizers.filter(
    (organizer) => organizer.isVerified
  );

  return (
    <main className="min-h-screen bg-[#f4f2eb] px-4 py-7 text-slate-900 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto max-w-6xl">

        {/* Header */}
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-800">
              Campus Companion
            </p>

            <h1 className="text-3xl font-bold text-slate-900">
              Admin Dashboard
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              Manage organizer applications and verification.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Logout
          </button>
        </header>

        {/* Summary Cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Pending Applications
            </p>

            <p className="mt-2 text-3xl font-bold text-amber-600">
              {unverifiedOrganizers.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Verified Organizers
            </p>

            <p className="mt-2 text-3xl font-bold text-emerald-800">
              {verifiedOrganizers.length}
            </p>
          </div>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {/* Organizer Applications */}
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">
              Organizer Applications
            </h2>

            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              {unverifiedOrganizers.length} Pending
            </span>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <p className="text-sm text-slate-500">
                Loading applications...
              </p>
            </div>
          ) : unverifiedOrganizers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <p className="font-medium text-slate-700">
                No pending organizer applications.
              </p>

              <p className="mt-1 text-sm text-slate-500">
                New applications will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {unverifiedOrganizers.map((organizer) => (
                <div
                  key={organizer.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex flex-col justify-between gap-5 md:flex-row">
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-slate-900">
                        {organizer.organizationName}
                      </h3>

                      <div className="mt-3 space-y-2 text-sm text-slate-600">
                        <p>
                          <strong className="text-slate-800">
                            Applicant:
                          </strong>{" "}
                          {organizer.user?.name}
                        </p>

                        <p>
                          <strong className="text-slate-800">
                            Email:
                          </strong>{" "}
                          {organizer.user?.email}
                        </p>

                        <p>
                          <strong className="text-slate-800">
                            Organization Type:
                          </strong>{" "}
                          {organizer.organizationType?.replaceAll("_", " ")}
                        </p>

                        <p className="break-all">
                          <strong className="text-slate-800">
                            Website:
                          </strong>{" "}
                          {organizer.website ? (
                            <a
                              href={organizer.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-800 hover:underline"
                            >
                              {organizer.website}
                            </a>
                          ) : (
                            "Not provided"
                          )}
                        </p>

                        <p>
                          <strong className="text-slate-800">
                            Submitted:
                          </strong>{" "}
                          {new Date(
                            organizer.createdAt
                          ).toLocaleDateString()}
                        </p>
                      </div>

                      <span className="mt-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                        Pending Verification
                      </span>
                    </div>

                    <div className="flex shrink-0 items-start gap-3">
                      <button
                        onClick={() =>
                          handleDecision(organizer.id, "APPROVE")
                        }
                        disabled={processingId === organizer.id}
                        className="rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {processingId === organizer.id
                          ? "Processing..."
                          : "Approve"}
                      </button>

                      <button
                        onClick={() =>
                          handleDecision(organizer.id, "REJECT")
                        }
                        disabled={processingId === organizer.id}
                        className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {processingId === organizer.id
                          ? "Processing..."
                          : "Reject"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Verified Organizers */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">
              Verified Organizers
            </h2>

            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              {verifiedOrganizers.length} Verified
            </span>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <p className="text-sm text-slate-500">
                Loading verified organizers...
              </p>
            </div>
          ) : verifiedOrganizers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <p className="text-sm text-slate-500">
                No verified organizers yet.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {verifiedOrganizers.map((organizer) => (
                <div
                  key={organizer.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <h3 className="font-bold text-slate-900">
                    {organizer.organizationName}
                  </h3>

                  <p className="mt-2 text-sm text-slate-600">
                    {organizer.user?.name} · {organizer.user?.email}
                  </p>

                  <span className="mt-3 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Verified
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Refresh */}
        <div className="mt-8 flex justify-end">
          <button
            onClick={loadOrganizers}
            disabled={loading}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Applications"}
          </button>
        </div>

      </div>
    </main>
  );
}
