

"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import PeerNavbar from "@/components/PeerNavbar";
import TrackedRegistrationLink from "@/components/TrackedRegistrationLink";
import SaveOpportunityButton from "@/components/SaveOpportunityButton";

function OpportunityDetailsContent() {
  const { id } = useParams();
  const router = useRouter();

  const [opportunity, setOpportunity] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  // Check the current session
  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        if (!response.ok) {
          router.replace("/");
          return;
        }

        const data = await response.json();

        if (data.user?.role === "ORGANIZER") {
          router.replace("/organizer");
          return;
        }

        if (data.user?.role === "ADMIN") {
          router.replace("/admin");
          return;
        }

        setUser(data.user);
      } catch {
        router.replace("/");
      } finally {
        setCheckingSession(false);
      }
    }

    checkSession();
  }, [router]);

  // Load opportunity details
  useEffect(() => {
    if (!id) return;

    async function loadOpportunity() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/opportunities/${id}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Could not load opportunity."
          );
        }

        setOpportunity(data.opportunity);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadOpportunity();
  }, [id]);

  // Logout
  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      router.replace("/");
    } catch (err) {
      console.error(err);
    }
  }

  const formatDate = (date) => {
    if (!date) return "Not specified";

    return new Date(date).toLocaleString("en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

const navigationItems = user
  ? [
      { label: "Browse", href: "/" },
      { label: "Discover Opportunities", href: "/?tab=opportunities" },
      { label: "Saved Opportunities", href: "/?tab=saved-opportunities" },
      { label: "Upload", href: "/?tab=upload" },
      { label: "My Resources", href: "/?tab=my-resources" },
      { label: "Discussions", href: "/discussions" },
      { label: "Find a tutor", href: "/tutoring" },
      { label: "My requests", href: "/tutoring/requests" },
      { label: "My tutor profile", href: "/tutoring/profile" },
    ]
  : [];

  const mapUrl =
    opportunity?.latitude != null &&
    opportunity?.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${opportunity.latitude}&mlon=${opportunity.longitude}#map=16/${opportunity.latitude}/${opportunity.longitude}`
      : null;

  // Loading state
  if (checkingSession || loading) {
    return (
      <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
        <PeerNavbar
          navItems={navigationItems}
          user={user}
          onLogout={handleLogout}
          profileHref={null}
          searchValue=""
          onSearchChange={() => {}}
          onSearchSubmit={(event) => event.preventDefault()}
        />

        <div className="mx-auto w-full px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
          <div className="mx-auto max-w-5xl animate-pulse rounded-2xl bg-white p-8 shadow-sm">
            <div className="h-8 w-2/3 rounded bg-gray-200" />
            <div className="mt-5 h-4 w-1/3 rounded bg-gray-200" />
            <div className="mt-8 h-32 rounded bg-gray-200" />
          </div>
        </div>
      </main>
    );
  }

  // Error state
  if (error || !opportunity) {
    return (
      <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
        <PeerNavbar
          navItems={navigationItems}
          user={user}
          onLogout={handleLogout}
          profileHref={null}
          searchValue=""
          onSearchChange={() => {}}
          onSearchSubmit={(event) => event.preventDefault()}
        />

        <div className="mx-auto w-full px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
          <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-slate-900">
              Opportunity unavailable
            </h1>

            <p className="mt-3 text-slate-600">
              {error || "This opportunity could not be found."}
            </p>

            <button
              onClick={() => router.push("/")}
              className="mt-6 rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white hover:bg-emerald-900"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
      <PeerNavbar
        navItems={navigationItems}
        user={user}
        onLogout={handleLogout}
        profileHref={null}
        searchValue=""
        onSearchChange={() => {}}
        onSearchSubmit={(event) => event.preventDefault()}
      />

      <div className="mx-auto w-full px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
        <div className="mx-auto max-w-5xl">

          {/* Back button */}
          <button
            onClick={() => router.back()}
            className="mb-5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            ← Back
          </button>

          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

            {/* Header */}
            <div className="border-b border-slate-200 p-6 sm:p-8">

              <div className="mb-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  {opportunity.scope.replaceAll("_", " ")}
                </span>

                <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                  {opportunity.category.replaceAll("_", " ")}
                </span>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {opportunity.isAcademic
                    ? "Academic"
                    : "Non-academic"}
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {opportunity.title}
              </h1>

              <p className="mt-3 text-slate-600">
                Organized by{" "}
                <span className="font-semibold text-slate-900">
                  {opportunity.organizationName}
                </span>
              </p>

              {opportunity.organizer?.name && (
                <p className="mt-1 text-sm text-slate-500">
                  Published by {opportunity.organizer.name}
                </p>
              )}
            </div>

            <div className="space-y-8 p-6 sm:p-8">

              {/* Description */}
              <section>
                <h2 className="text-lg font-bold text-slate-900">
                  About this Opportunity
                </h2>

                <p className="mt-3 whitespace-pre-line leading-7 text-slate-600">
                  {opportunity.description}
                </p>
              </section>

              {/* Important Dates */}
              <section>
                <h2 className="text-lg font-bold text-slate-900">
                  Important Dates
                </h2>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">

                  <div className="rounded-xl bg-[#f4f2eb] p-4">
                    <p className="text-sm text-slate-500">
                      Start Date
                    </p>

                    <p className="mt-2 font-semibold text-slate-900">
                      {formatDate(opportunity.startsAt)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#f4f2eb] p-4">
                    <p className="text-sm text-slate-500">
                      End Date
                    </p>

                    <p className="mt-2 font-semibold text-slate-900">
                      {formatDate(opportunity.endsAt)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#f4f2eb] p-4">
                    <p className="text-sm text-slate-500">
                      Registration Deadline
                    </p>

                    <p className="mt-2 font-semibold text-slate-900">
                      {formatDate(opportunity.deadline)}
                    </p>
                  </div>

                </div>
              </section>

              {/* Location */}
              <section>
                <h2 className="text-lg font-bold text-slate-900">
                  Location
                </h2>

                <div className="mt-3 rounded-xl bg-[#f4f2eb] p-4">

                  <p className="font-semibold text-slate-900">
                    {opportunity.locationName ||
                      "Location not specified"}
                  </p>

                  {opportunity.address && (
                    <p className="mt-2 text-sm text-slate-600">
                      {opportunity.address}
                    </p>
                  )}

                  {mapUrl && (
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-block text-sm font-semibold text-emerald-800 hover:underline"
                    >
                      View on OpenStreetMap →
                    </a>
                  )}
                </div>
              </section>

              {/* Registration */}
              <section className="rounded-2xl bg-emerald-50 p-6">

                <h2 className="text-lg font-bold text-slate-900">
                  Interested in this Opportunity?
                </h2>

                <p className="mt-2 text-sm text-slate-600">
                  Visit the organizer's registration page to learn
                  more and register.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <SaveOpportunityButton
                    opportunityId={opportunity.id}
                  />

                  <TrackedRegistrationLink
                    opportunityId={opportunity.id}
                    registrationUrl={opportunity.registrationUrl}
                  />
                </div>

              </section>

            </div>
          </article>
        </div>
      </div>
    </main>
  );
}

export default function OpportunityDetailsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#f4f2eb] p-8">
          <div className="mx-auto max-w-5xl animate-pulse rounded-2xl bg-white p-8 shadow-sm">
            <div className="h-8 w-2/3 rounded bg-gray-200" />
            <div className="mt-5 h-4 w-1/3 rounded bg-gray-200" />
            <div className="mt-8 h-32 rounded bg-gray-200" />
          </div>
        </main>
      }
    >
      <OpportunityDetailsContent />
    </Suspense>
  );
}
