
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import TrackedRegistrationLink from "@/components/TrackedRegistrationLink";
import SaveOpportunityButton from "@/components/SaveOpportunityButton";

function OpportunityDetailsContent() {
  const { id } = useParams();
  const router = useRouter();

  const [opportunity, setOpportunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const formatDate = (date) => {
    if (!date) return "Not specified";

    return new Date(date).toLocaleString("en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 p-8">
        <div className="mx-auto max-w-4xl animate-pulse rounded-xl bg-white p-8">
          <div className="h-8 w-2/3 rounded bg-gray-200" />
          <div className="mt-5 h-4 w-1/3 rounded bg-gray-200" />
          <div className="mt-8 h-32 rounded bg-gray-200" />
        </div>
      </main>
    );
  }

  if (error || !opportunity) {
    return (
      <main className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-3xl rounded-xl border bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-gray-900">
            Opportunity unavailable
          </h1>

          <p className="mt-3 text-gray-600">
            {error || "This opportunity could not be found."}
          </p>

          <button
            onClick={() => router.push("/opportunities")}
            className="mt-6 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            Back to Opportunities
          </button>
        </div>
      </main>
    );
  }

  const mapUrl =
    opportunity.latitude != null &&
    opportunity.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${opportunity.latitude}&mlon=${opportunity.longitude}#map=16/${opportunity.latitude}/${opportunity.longitude}`
      : null;

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">

        <button
          onClick={() => router.push("/opportunities")}
          className="mb-6 text-sm font-semibold text-blue-600 hover:underline"
        >
          ← Back to Opportunities
        </button>

        <article className="overflow-hidden rounded-xl border bg-white shadow-sm">

          <div className="border-b p-6 sm:p-8">

            <div className="mb-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {opportunity.scope.replaceAll("_", " ")}
              </span>

              <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                {opportunity.category.replaceAll("_", " ")}
              </span>

              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                {opportunity.isAcademic
                  ? "Academic"
                  : "Non-academic"}
              </span>
            </div>

            <h1 className="text-3xl font-bold text-gray-900">
              {opportunity.title}
            </h1>

            <p className="mt-3 text-gray-600">
              Organized by{" "}
              <span className="font-semibold text-gray-900">
                {opportunity.organizationName}
              </span>
            </p>

            {opportunity.organizer?.name && (
              <p className="mt-1 text-sm text-gray-500">
                Published by {opportunity.organizer.name}
              </p>
            )}
          </div>

          <div className="space-y-8 p-6 sm:p-8">

            {/* Description */}
            <section>
              <h2 className="text-lg font-bold text-gray-900">
                About this Opportunity
              </h2>

              <p className="mt-3 whitespace-pre-line leading-7 text-gray-600">
                {opportunity.description}
              </p>
            </section>

            {/* Dates */}
            <section>
              <h2 className="text-lg font-bold text-gray-900">
                Important Dates
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg bg-gray-50 p-4">
                  <p className="text-sm text-gray-500">
                    Start Date
                  </p>
                  <p className="mt-2 font-semibold text-gray-900">
                    {formatDate(opportunity.startsAt)}
                  </p>
                </div>

                <div className="rounded-lg bg-gray-50 p-4">
                  <p className="text-sm text-gray-500">
                    End Date
                  </p>
                  <p className="mt-2 font-semibold text-gray-900">
                    {formatDate(opportunity.endsAt)}
                  </p>
                </div>

                <div className="rounded-lg bg-gray-50 p-4">
                  <p className="text-sm text-gray-500">
                    Registration Deadline
                  </p>
                  <p className="mt-2 font-semibold text-gray-900">
                    {formatDate(opportunity.deadline)}
                  </p>
                </div>
              </div>
            </section>

            {/* Location */}
            <section>
              <h2 className="text-lg font-bold text-gray-900">
                Location
              </h2>

              <div className="mt-3 rounded-lg bg-gray-50 p-4">
                <p className="font-semibold text-gray-900">
                  {opportunity.locationName || "Location not specified"}
                </p>

                {opportunity.address && (
                  <p className="mt-2 text-sm text-gray-600">
                    {opportunity.address}
                  </p>
                )}

                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-block text-sm font-semibold text-blue-600 hover:underline"
                  >
                    View on OpenStreetMap →
                  </a>
                )}
              </div>
            </section>

            {/* Registration */}
            <section className="rounded-xl bg-blue-50 p-6">
              <h2 className="text-lg font-bold text-gray-900">
                Interested in this Opportunity?
              </h2>

              <p className="mt-2 text-sm text-gray-600">
                Visit the organizer's registration page to learn
                more and register.
              </p>

              <SaveOpportunityButton
                opportunityId={opportunity.id}
              />

              <TrackedRegistrationLink
                opportunityId={opportunity.id}
                registrationUrl={opportunity.registrationUrl}
              />
            </section>

          </div>
        </article>
      </div>
    </main>
  );
}

export default function OpportunityDetailsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-gray-50 p-8">
          <div className="mx-auto max-w-4xl animate-pulse rounded-xl bg-white p-8">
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

