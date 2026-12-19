


"use client";

import { useEffect, useState } from "react";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";

const primaryButton =
  "rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50";

export default function OrganizerDashboard() {
  const [activeTab, setActiveTab] = useState("analytics");

  const [opportunities, setOpportunities] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [organizer, setOrganizer] = useState(null);

  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(true);

  const [error, setError] = useState("");
  const [analyticsError, setAnalyticsError] = useState("");
  const [profileError, setProfileError] = useState("");

  const [loggingOut, setLoggingOut] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");

  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    organizationName: "",
    organizationType: "",
    website: "",
  });

  async function loadOrganizerProfile() {
    try {
      setProfileLoading(true);
      setProfileError("");

      const response = await fetch("/api/organizer/profile");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load organizer information.");
      }

      setOrganizer(data.organizer);

      setProfileForm({
        name: data.organizer.name || "",
        email: data.organizer.email || "",
        organizationName: data.organizer.organizationName || "",
        organizationType: data.organizer.organizationType || "",
        website: data.organizer.website || "",
      });
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileLoading(false);
    }
  }

  function handleProfileChange(e) {
    const { name, value } = e.target;
    setProfileForm((previous) => ({ ...previous, [name]: value }));
  }

  function cancelProfileEdit() {
    if (organizer) {
      setProfileForm({
        name: organizer.name || "",
        email: organizer.email || "",
        organizationName: organizer.organizationName || "",
        organizationType: organizer.organizationType || "",
        website: organizer.website || "",
      });
    }

    setEditingProfile(false);
    setProfileMessage("");
  }

  async function saveProfile() {
    try {
      setSavingProfile(true);
      setProfileMessage("");

      const response = await fetch("/api/organizer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update organizer information.");
      }

      setOrganizer((previous) => ({
        ...previous,
        ...data.organizer,
      }));

      setProfileMessage("Profile updated successfully!");
      setEditingProfile(false);
    } catch (err) {
      setProfileMessage(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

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

  async function loadAnalytics() {
    try {
      setAnalyticsLoading(true);
      setAnalyticsError("");

      const response = await fetch("/api/opportunities/analytics");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load analytics.");
      }

      setAnalytics(data);
    } catch (err) {
      setAnalyticsError(err.message);
    } finally {
      setAnalyticsLoading(false);
    }
  }

  async function refreshDashboard() {
    await Promise.all([
      loadOpportunities(),
      loadAnalytics(),
      loadOrganizerProfile(),
    ]);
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
        body: JSON.stringify({ isPublished: !item.isPublished }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not update publication status.");
      }

      setOpportunities((previous) =>
        previous.map((opportunity) =>
          opportunity.id === item.id ? data.opportunity : opportunity
        )
      );

      await loadAnalytics();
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

      await loadAnalytics();
    } catch (err) {
      alert(err.message);
    }
  }

  useEffect(() => {
    loadOpportunities();
    loadAnalytics();
    loadOrganizerProfile();
  }, []);

  const totals = analytics?.totals || {
    views: 0,
    saves: 0,
    registrationClicks: 0,
  };

  const metricCards = [
    {
      title: "Total Views",
      value: totals.views,
      description: "Times students viewed your opportunities",
      icon: "◉",
    },
    {
      title: "Total Saves",
      value: totals.saves,
      description: "Times students saved your opportunities",
      icon: "♡",
    },
    {
      title: "Registration Clicks",
      value: totals.registrationClicks,
      description: "Clicks on registration links",
      icon: "↗",
    },
  ];

  return (
    <main className="min-h-screen bg-[#f4f2eb] px-4 py-7 text-slate-900 sm:px-6 sm:py-9 lg:px-8">
      <div className="mx-auto w-full max-w-6xl">

        {/* Dashboard Header */}
        <header className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              Campus Companion
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
              Organizer Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Create and manage your opportunities.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href="/organizer/create"
              className={primaryButton}
            >
              + Create Opportunity
            </a>

            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </header>

        {/* Organizer Information */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Organizer Information
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Your personal and organization details.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {organizer && (
                <span
                  className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                    organizer.isVerified
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {organizer.isVerified
                    ? "Verified Organizer"
                    : "Pending Verification"}
                </span>
              )}

              {!profileLoading && organizer && !editingProfile && (
                <button
                  onClick={() => {
                    setProfileMessage("");
                    setEditingProfile(true);
                  }}
                  className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                >
                  Edit Profile
                </button>
              )}
            </div>
          </div>

          {profileLoading && (
            <p className="py-4 text-center text-sm text-slate-500">
              Loading organizer information...
            </p>
          )}

          {profileError && (
            <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {profileError}
            </div>
          )}

          {profileMessage && (
            <div
              className={`mb-4 rounded-lg p-4 text-sm ${
                profileMessage.includes("successfully")
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {profileMessage}
            </div>
          )}

          {!profileLoading && !profileError && organizer && (
            <>
              {editingProfile ? (
                <div>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={profileForm.name}
                        onChange={handleProfileChange}
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={profileForm.email}
                        onChange={handleProfileChange}
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Organization Name *
                      </label>
                      <input
                        type="text"
                        name="organizationName"
                        value={profileForm.organizationName}
                        onChange={handleProfileChange}
                        className={inputClass}
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Organization Type *
                      </label>
                      <select
                        name="organizationType"
                        value={profileForm.organizationType}
                        onChange={handleProfileChange}
                        className={inputClass}
                        required
                      >
                        <option value="DEPARTMENT">Department</option>
                        <option value="CLUB">Club</option>
                        <option value="FACULTY">Faculty</option>
                        <option value="UNIVERSITY_ORGANIZATION">
                          University Organization
                        </option>
                        <option value="COMPANY">Company</option>
                        <option value="NGO">NGO</option>
                        <option value="OTHER_INSTITUTION">
                          Other Institution
                        </option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        Website
                      </label>
                      <input
                        type="url"
                        name="website"
                        value={profileForm.website}
                        onChange={handleProfileChange}
                        placeholder="https://example.com"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <button
                      onClick={saveProfile}
                      disabled={savingProfile}
                      className={primaryButton}
                    >
                      {savingProfile ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      onClick={cancelProfileEdit}
                      disabled={savingProfile}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    ["Full Name", organizer.name],
                    ["Email Address", organizer.email],
                    ["Organization Name", organizer.organizationName],
                    [
                      "Organization Type",
                      organizer.organizationType.replaceAll("_", " "),
                    ],
                    ["Website", organizer.website || "Not provided"],
                    [
                      "Account Created",
                      new Date(organizer.accountCreatedAt).toLocaleDateString(),
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-slate-100 bg-[#f8f8f5] p-4"
                    >
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {label}
                      </p>

                      {label === "Website" && organizer.website ? (
                        <a
                          href={organizer.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 block break-all font-semibold text-emerald-800 hover:underline"
                        >
                          {value}
                        </a>
                      ) : (
                        <p className="mt-2 break-words font-semibold text-slate-900">
                          {value}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {/* Dashboard Tabs */}
        <nav className="mb-6 flex flex-wrap gap-5 border-b border-slate-300">
          <button
            onClick={() => setActiveTab("analytics")}
            className={`border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === "analytics"
                ? "border-emerald-800 text-emerald-800"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Engagement Analytics
          </button>

          <button
            onClick={() => setActiveTab("opportunities")}
            className={`border-b-2 px-1 py-3 text-sm font-semibold transition ${
              activeTab === "opportunities"
                ? "border-emerald-800 text-emerald-800"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            My Opportunities
          </button>
        </nav>

        {/* Engagement Analytics */}
        {activeTab === "analytics" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Engagement Analytics
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Monitor how students interact with your published opportunities.
                </p>
              </div>

              <button
                onClick={loadAnalytics}
                disabled={analyticsLoading}
                className="text-sm font-semibold text-emerald-800 hover:underline disabled:opacity-50"
              >
                {analyticsLoading ? "Refreshing..." : "Refresh Analytics"}
              </button>
            </div>

            {analyticsLoading && (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading analytics...
              </p>
            )}

            {analyticsError && (
              <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                {analyticsError}
              </div>
            )}

            {!analyticsLoading && !analyticsError && analytics && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  {metricCards.map((metric) => (
                    <div
                      key={metric.title}
                      className="rounded-xl border border-slate-200 bg-[#f8f8f5] p-5"
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-600">
                          {metric.title}
                        </p>
                        <span className="text-xl text-emerald-800">
                          {metric.icon}
                        </span>
                      </div>

                      <p className="mt-3 text-3xl font-bold text-slate-900">
                        {metric.value.toLocaleString()}
                      </p>

                      <p className="mt-2 text-xs text-slate-500">
                        {metric.description}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-8">
                  <h3 className="mb-4 text-lg font-semibold text-slate-900">
                    Opportunity Performance
                  </h3>

                  {analytics.opportunities.length === 0 ? (
                    <p className="rounded-xl bg-[#f8f8f5] p-6 text-center text-sm text-slate-600">
                      Publish an opportunity to start viewing its engagement statistics.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {analytics.opportunities.map((item) => {
                        const maxEngagement = Math.max(
                          item.views,
                          item.saves,
                          item.registrationClicks,
                          1
                        );

                        const metrics = [
                          { label: "Views", value: item.views },
                          { label: "Saves", value: item.saves },
                          {
                            label: "Registration Clicks",
                            value: item.registrationClicks,
                          },
                        ];

                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-200 p-5"
                          >
                            <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                              <div>
                                <h4 className="font-semibold text-slate-900">
                                  {item.title}
                                </h4>
                                <p className="mt-1 text-xs text-slate-500">
                                  {item.category.replaceAll("_", " ")}
                                </p>
                              </div>

                              <span className="text-xs text-slate-500">
                                Total Engagement:{" "}
                                {item.views + item.saves + item.registrationClicks}
                              </span>
                            </div>

                            <div className="space-y-4">
                              {metrics.map((metric) => (
                                <div key={metric.label}>
                                  <div className="mb-1 flex justify-between text-sm">
                                    <span className="text-slate-600">
                                      {metric.label}
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                      {metric.value}
                                    </span>
                                  </div>

                                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-emerald-700 transition-all"
                                      style={{
                                        width: `${
                                          (metric.value / maxEngagement) * 100
                                        }%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* My Opportunities */}
        {activeTab === "opportunities" && (
          <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-600">
                  Total Opportunities
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-900">
                  {loading ? "..." : opportunities.length}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm text-slate-600">
                  Published Opportunities
                </p>
                <p className="mt-2 text-3xl font-bold text-emerald-800">
                  {loading
                    ? "..."
                    : opportunities.filter((item) => item.isPublished).length}
                </p>
              </div>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    My Opportunities
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Manage the opportunities published by your organization.
                  </p>
                </div>

                <button
                  onClick={refreshDashboard}
                  disabled={loading || analyticsLoading}
                  className="text-sm font-semibold text-emerald-800 hover:underline disabled:opacity-50"
                >
                  Refresh Dashboard
                </button>
              </div>

              {loading && (
                <p className="py-8 text-center text-sm text-slate-500">
                  Loading opportunities...
                </p>
              )}

              {error && (
                <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
                  {error}
                </div>
              )}

              {!loading && !error && opportunities.length === 0 && (
                <div className="py-12 text-center">
                  <p className="text-sm text-slate-600">
                    You haven't created any opportunities yet.
                  </p>
                  <a
                    href="/organizer/create"
                    className="mt-3 inline-block font-semibold text-emerald-800 hover:underline"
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
                      className="rounded-xl border border-slate-200 p-5 transition hover:shadow-sm"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row">
                        <div>
                          <h3 className="text-lg font-semibold text-slate-900">
                            {item.title}
                          </h3>
                          <p className="mt-1 text-sm text-slate-500">
                            {item.organizationName}
                          </p>
                        </div>

                        <span
                          className={`h-fit w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                            item.isPublished
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {item.isPublished ? "Published" : "Unpublished"}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-800">
                          {item.scope.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                          {item.category.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                          {item.isAcademic ? "Academic" : "Non-academic"}
                        </span>
                      </div>

                      <p className="mt-4 line-clamp-2 text-sm text-slate-600">
                        {item.description}
                      </p>

                      <p className="mt-3 text-xs text-slate-500">
                        Created: {new Date(item.createdAt).toLocaleDateString()}
                      </p>

                      <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                        <a
                          href={`/organizer/edit/${item.id}`}
                          className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                        >
                          Edit
                        </a>

                        <button
                          onClick={() => togglePublish(item)}
                          className="rounded-lg bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
                        >
                          {item.isPublished ? "Unpublish" : "Publish"}
                        </button>

                        <button
                          onClick={() => deleteOpportunity(item)}
                          className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
