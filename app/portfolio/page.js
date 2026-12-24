
"use client";

import PeerNavbar from "@/components/PeerNavbar";
import { useEffect, useState } from "react";

const CATEGORIES = [
  { value: "ACADEMIC", label: "Academic", icon: "🎓" },
  { value: "EXTRACURRICULAR", label: "Extracurricular", icon: "🏆" },
  { value: "PROFESSIONAL", label: "Professional", icon: "💼" },
];

export default function PortfolioPage() {
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    title: "",
    category: "ACADEMIC",
    visibility: "PRIVATE",
    description: "",
    achievedOn: "",
    evidenceUrl: "",
  });

  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Something went wrong.");
    }

    return result;
  }

  async function loadAchievements() {
    try {
      setLoading(true);

      const params = new URLSearchParams();

      if (categoryFilter) {
        params.set("category", categoryFilter);
      }

      const result = await apiRequest(
        `/api/achievements?${params.toString()}`
      );

      setAchievements(result.data || []);
    } catch (error) {
      setNoticeType("error");
      setNotice(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAchievements();
  }, [categoryFilter]);

  function resetForm() {
    setForm({
      title: "",
      category: "ACADEMIC",
      visibility: "PRIVATE",
      description: "",
      achievedOn: "",
      evidenceUrl: "",
    });

    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setNotice("");

      const url = editingId
        ? `/api/achievements/${editingId}`
        : "/api/achievements";

      const method = editingId ? "PATCH" : "POST";

      const result = await apiRequest(url, {
        method,
        body: JSON.stringify(form),
      });

      setNoticeType("success");
      setNotice(result.message);

      resetForm();
      await loadAchievements();
    } catch (error) {
      setNoticeType("error");
      setNotice(error.message);
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(achievement) {
    setForm({
      title: achievement.title || "",
      category: achievement.category,
      visibility: achievement.visibility || "PRIVATE",
      description: achievement.description || "",
      achievedOn: new Date(achievement.achievedOn)
        .toISOString()
        .slice(0, 10),
      evidenceUrl: achievement.evidenceUrl || "",
    });

    setEditingId(achievement.id);
    setNotice("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this achievement?"
    );

    if (!confirmed) return;

    try {
      const result = await apiRequest(
        `/api/achievements/${id}`,
        { method: "DELETE" }
      );

      setNoticeType("success");
      setNotice(result.message);

      if (editingId === id) {
        resetForm();
      }

      await loadAchievements();
    } catch (error) {
      setNoticeType("error");
      setNotice(error.message);
    }
  }

  function getCategoryInfo(category) {
    return CATEGORIES.find(
      (item) => item.value === category
    ) || CATEGORIES[0];
  }

  const totalAchievements = achievements.length;

  return (
    <>
      <PeerNavbar />

      <main className="min-h-screen bg-[#f4f2eb] px-4 py-8 text-slate-900 sm:px-6">
        <div className="mx-auto max-w-7xl">

          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-extrabold sm:text-4xl">
              My Achievement Portfolio
            </h1>

            <p className="mt-2 max-w-2xl text-slate-600">
              Keep track of your academic, extracurricular,
              and professional achievements in one place.
            </p>
          </div>

          {/* Summary */}
          <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {CATEGORIES.map((category) => {
              const count = achievements.filter(
                (item) => item.category === category.value
              ).length;

              return (
                <div
                  key={category.value}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">
                      {category.icon}
                    </span>

                    <span className="text-2xl font-extrabold text-emerald-800">
                      {count}
                    </span>
                  </div>

                  <p className="mt-3 font-semibold text-slate-700">
                    {category.label}
                  </p>

                  <p className="text-sm text-slate-500">
                    Achievements
                  </p>
                </div>
              );
            })}
          </div>

          {/* Add / Edit Form */}
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6">
              <h2 className="text-xl font-bold">
                {editingId ? "Edit Achievement" : "Add New Achievement"}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Record a new milestone in your student journey.
              </p>
            </div>

            {notice && (
              <div
                role="alert"
                className={`mb-5 rounded-lg border px-4 py-3 text-sm ${
                  noticeType === "error"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Achievement Title *
                  </label>

                  <input
                    type="text"
                    required
                    maxLength={191}
                    value={form.title}
                    onChange={(e) =>
                      setForm({ ...form, title: e.target.value })
                    }
                    placeholder="e.g. Academic Excellence Award"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Category *
                  </label>

                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-600"
                  >
                    {CATEGORIES.map((category) => (
                      <option
                        key={category.value}
                        value={category.value}
                      >
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Visibility *
                  </label>

                  <select
                    value={form.visibility}
                    onChange={(e) =>
                      setForm({ ...form, visibility: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-emerald-600"
                  >
                    <option value="PRIVATE">
                      Private - Only me
                    </option>

                    <option value="PUBLIC">
                      Public - Visible to others
                    </option>
                  </select>

                  <p className="mt-1 text-xs text-slate-500">
                    Private achievements are visible only to you.
                  </p>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Achievement Date *
                  </label>

                  <input
                    type="date"
                    required
                    value={form.achievedOn}
                    onChange={(e) =>
                      setForm({ ...form, achievedOn: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold">
                    Certificate / Evidence URL
                  </label>

                  <input
                    type="url"
                    maxLength={500}
                    value={form.evidenceUrl}
                    onChange={(e) =>
                      setForm({ ...form, evidenceUrl: e.target.value })
                    }
                    placeholder="https://example.com/certificate"
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-emerald-600"
                  />
                </div>

              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold">
                  Description
                </label>

                <textarea
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Describe your achievement..."
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-800 px-6 py-3 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Achievement"
                      : "Save Achievement"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-slate-300 px-6 py-3 font-semibold hover:bg-slate-50"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

            </form>
          </section>

          {/* Achievement List */}
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">
                  My Achievements
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {totalAchievements} achievement(s) found
                </p>
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-emerald-600"
              >
                <option value="">All Categories</option>

                {CATEGORIES.map((category) => (
                  <option
                    key={category.value}
                    value={category.value}
                  >
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="rounded-xl bg-white p-10 text-center text-slate-500">
                Loading achievements...
              </div>
            ) : achievements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <div className="mb-3 text-4xl">🏅</div>

                <h3 className="text-lg font-bold">
                  No achievements found
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Add your first achievement using the form above.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {achievements.map((achievement) => {
                  const category = getCategoryInfo(
                    achievement.category
                  );

                  return (
                    <article
                      key={achievement.id}
                      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                    >
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <span className="text-2xl">
                          {category.icon}
                        </span>

                        <div className="flex flex-wrap justify-end gap-2">
                          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                            {category.label}
                          </span>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              achievement.visibility === "PUBLIC"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {achievement.visibility === "PUBLIC"
                              ? "🌐 Public"
                              : "🔒 Private"}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-lg font-bold">
                        {achievement.title}
                      </h3>

                      <p className="mt-2 text-sm text-slate-500">
                        Achieved on:{" "}
                        {new Date(achievement.achievedOn).toLocaleDateString()}
                      </p>

                      <p className="mt-3 flex-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                        {achievement.description || "No description provided."}
                      </p>

                      {achievement.evidenceUrl && (
                        <a
                          href={achievement.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex w-fit text-sm font-semibold text-emerald-700 hover:underline"
                        >
                          View Certificate / Evidence ↗
                        </a>
                      )}

                      <div className="mt-5 flex gap-3 border-t border-slate-100 pt-4">
                        <button
                          onClick={() => handleEdit(achievement)}
                          className="flex-1 rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => handleDelete(achievement.id)}
                          className="flex-1 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

        </div>
      </main>
    </>
  );
}
