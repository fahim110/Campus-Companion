
"use client";

import { useState } from "react";

export default function CreateOpportunityPage() {
  const [form, setForm] = useState({
    title: "",
    description: "",
    scope: "ON_CAMPUS",
    category: "WORKSHOP",
    isAcademic: true,
    organizationName: "",
    registrationUrl: "",
    startsAt: "",
    endsAt: "",
    deadline: "",
    locationName: "",
    address: "",
    latitude: "",
    longitude: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        startsAt: form.startsAt || null,
        endsAt: form.endsAt || null,
        deadline: form.deadline || null,
        latitude:
          form.latitude === "" ? null : Number(form.latitude),
        longitude:
          form.longitude === "" ? null : Number(form.longitude),
      };

      const response = await fetch("/api/opportunities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not create opportunity.");
      }

      setMessage("Opportunity created and published successfully!");

      setTimeout(() => {
        window.location.href = "/organizer";
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass = "mb-2 block text-sm font-semibold text-gray-700";

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="mx-auto max-w-3xl">

        <div className="mb-6">
          <a
            href="/organizer"
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            ← Back to Dashboard
          </a>

          <h1 className="mt-4 text-3xl font-bold text-gray-900">
            Create Opportunity
          </h1>

          <p className="mt-2 text-gray-600">
            Publish a new opportunity for students to discover.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border bg-white p-6 shadow-sm sm:p-8"
        >

          {/* Basic Information */}
          <section>
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              Basic Information
            </h2>

            <div className="mb-5">
              <label className={labelClass}>Opportunity Title *</label>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                className={inputClass}
                placeholder="Example: National Programming Contest 2026"
                maxLength={191}
                required
              />
            </div>

            <div className="mb-5">
              <label className={labelClass}>Description *</label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                className={inputClass}
                rows={5}
                maxLength={5000}
                placeholder="Describe the opportunity, eligibility, benefits, and other details..."
                required
              />
            </div>

            <div className="mb-5">
              <label className={labelClass}>Organization Name *</label>
              <input
                name="organizationName"
                value={form.organizationName}
                onChange={handleChange}
                className={inputClass}
                placeholder="Example: BRAC University Computer Club"
                maxLength={191}
                required
              />
            </div>

            <div className="mb-5">
              <label className={labelClass}>Registration URL *</label>
              <input
                type="url"
                name="registrationUrl"
                value={form.registrationUrl}
                onChange={handleChange}
                className={inputClass}
                placeholder="https://example.com/register"
                maxLength={500}
                required
              />
            </div>
          </section>

          <hr />

          {/* Classification */}
          <section>
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              Classification
            </h2>

            <div className="mb-5">
              <label className={labelClass}>Opportunity Scope *</label>
              <select
                name="scope"
                value={form.scope}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="ON_CAMPUS">On Campus</option>
                <option value="OFF_CAMPUS">Off Campus</option>
              </select>
            </div>

            <div className="mb-5">
              <label className={labelClass}>Category *</label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="COMPETITION">Competition</option>
                <option value="SCHOLARSHIP">Scholarship</option>
                <option value="INTERNSHIP">Internship</option>
                <option value="JOB">Job</option>
                <option value="WORKSHOP">Workshop</option>
                <option value="SEMINAR">Seminar</option>
                <option value="CLUB_ACTIVITY">Club Activity</option>
                <option value="VOLUNTEERING">Volunteering</option>
                <option value="RESEARCH">Research</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                name="isAcademic"
                checked={form.isAcademic}
                onChange={handleChange}
                className="h-5 w-5 accent-blue-600"
              />
              <span className="text-sm font-medium text-gray-700">
                This is an academic opportunity
              </span>
            </label>
          </section>

          <hr />

          {/* Dates */}
          <section>
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              Important Dates
            </h2>

            <div className="mb-5">
              <label className={labelClass}>Start Date</label>
              <input
                type="datetime-local"
                name="startsAt"
                value={form.startsAt}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div className="mb-5">
              <label className={labelClass}>End Date</label>
              <input
                type="datetime-local"
                name="endsAt"
                value={form.endsAt}
                onChange={handleChange}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Registration Deadline</label>
              <input
                type="datetime-local"
                name="deadline"
                value={form.deadline}
                onChange={handleChange}
                className={inputClass}
              />
            </div>
          </section>

          <hr />

          {/* Location */}
          <section>
            <h2 className="mb-4 text-xl font-bold text-gray-900">
              Location Information
            </h2>

            <div className="mb-5">
              <label className={labelClass}>Location Name</label>
              <input
                name="locationName"
                value={form.locationName}
                onChange={handleChange}
                className={inputClass}
                placeholder="Example: BRAC University Auditorium"
                maxLength={191}
              />
            </div>

            <div className="mb-5">
              <label className={labelClass}>Full Address</label>
              <textarea
                name="address"
                value={form.address}
                onChange={handleChange}
                className={inputClass}
                rows={2}
                maxLength={500}
                placeholder="Enter the location address"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Latitude</label>
                <input
                  type="number"
                  step="any"
                  name="latitude"
                  value={form.latitude}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="23.7808"
                />
              </div>

              <div>
                <label className={labelClass}>Longitude</label>
                <input
                  type="number"
                  step="any"
                  name="longitude"
                  value={form.longitude}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="90.4074"
                />
              </div>
            </div>

            <p className="mt-2 text-xs text-gray-500">
              Coordinates are optional. We'll add OpenStreetMap location
              selection later.
            </p>
          </section>

          {/* Feedback */}
          {error && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
              {message}
            </div>
          )}

          {/* Submit */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <a
              href="/organizer"
              className="rounded-lg border px-6 py-3 text-center font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </a>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Publishing..." : "Publish Opportunity"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
