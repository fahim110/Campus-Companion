"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, credentials: "same-origin", cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "The request could not be completed.");
  return body;
}

function parseCourses(value) {
  return [...new Set(value.split(/[,\n]/).map((code) => code.trim().toUpperCase()).filter(Boolean))];
}

export default function ResourceRecommendations() {
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [preferencesLoading, setPreferencesLoading] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [courseText, setCourseText] = useState("");
  const [availableCourses, setAvailableCourses] = useState([]);
  const [interests, setInterests] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    request("/api/resources/recommendations")
      .then((result) => { if (active) setRecommendations(result.recommendations); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function openPreferences() {
    if (editing) { setEditing(false); return; }
    setEditing(true);
    setMessage("");
    setPreferencesReady(false);
    setPreferencesLoading(true);
    try {
      const result = await request("/api/resources/preferences");
      setCourseText(result.courseCodes.join(", "));
      setAvailableCourses(result.courses);
      setInterests(result.interests);
      setPreferencesReady(true);
    } catch (loadError) {
      setMessage(loadError.message);
    } finally {
      setPreferencesLoading(false);
    }
  }

  function toggleCourse(code) {
    const codes = parseCourses(courseText);
    setCourseText((codes.includes(code) ? codes.filter((item) => item !== code) : [...codes, code]).join(", "));
  }

  async function savePreferences(event) {
    event.preventDefault();
    const courseCodes = parseCourses(courseText);
    if (courseCodes.length > 20 || courseCodes.some((code) => code.length > 100)) {
      setMessage("Choose up to 20 course codes, each at most 100 characters.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await request("/api/resources/preferences", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseCodes, interests }),
      });
      setMessage("Preferences saved.");
      try {
        const result = await request("/api/resources/recommendations");
        setRecommendations(result.recommendations);
        setError("");
      } catch (loadError) {
        setError(loadError.message);
      }
    } catch (saveError) {
      setMessage(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  const selectedCourses = parseCourses(courseText);
  return (
    <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6" aria-labelledby="recommendations-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="recommendations-heading" className="text-xl font-bold">Recommended for you</h2>
          <p className="mt-1 text-sm text-slate-600">Suggestions based on your courses, interests and recent resource activity.</p>
        </div>
        <button type="button" onClick={openPreferences} aria-expanded={editing} className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
          {editing ? "Close preferences" : "Edit preferences"}
        </button>
      </div>
      {editing ? (
        <div className="mt-4 rounded-xl border border-slate-200 p-4">
          {preferencesLoading ? <p className="text-sm text-slate-600">Loading preferences…</p> : null}
          {preferencesReady ? (
            <form className="space-y-4" onSubmit={savePreferences}>
              <div>
                <label htmlFor="recommendation-courses" className="block text-sm font-semibold">Your course codes</label>
                <input id="recommendation-courses" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={courseText} onChange={(event) => setCourseText(event.target.value)} placeholder="CSE220, CSE471" maxLength={2200} />
                <p className="mt-1 text-xs text-slate-500">Separate codes with commas. You can also select available courses below.</p>
                {availableCourses.length ? <div className="mt-2 flex flex-wrap gap-2">{availableCourses.map((code) => (
                  <button key={code} type="button" onClick={() => toggleCourse(code)} aria-pressed={selectedCourses.includes(code)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${selectedCourses.includes(code) ? "border-emerald-800 bg-emerald-800 text-white" : "border-slate-300 text-slate-700"}`}>{code}</button>
                ))}</div> : null}
              </div>
              <div>
                <label htmlFor="recommendation-interests" className="block text-sm font-semibold">Academic interests</label>
                <input id="recommendation-interests" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={interests} onChange={(event) => setInterests(event.target.value)} maxLength={500} placeholder="Algorithms, web development" />
                <p className="mt-1 text-xs text-slate-500">Separate topics with commas.</p>
              </div>
              <button type="submit" disabled={saving} className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50">{saving ? "Saving…" : "Save preferences"}</button>
            </form>
          ) : null}
          {message ? <p className="mt-3 text-sm text-slate-700" role="status">{message}</p> : null}
        </div>
      ) : null}
      {loading ? <p className="mt-4 text-sm text-slate-600">Loading recommendations…</p> : error ? (
        <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>
      ) : recommendations.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">No suggestions yet. Shared resources from other students will appear here.</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {recommendations.map((resource) => (
            <Link key={resource.id} href={`/resources/${resource.id}`} className="rounded-xl border border-slate-200 p-4 hover:border-emerald-700 hover:bg-emerald-50">
              <p className="text-xs font-semibold text-emerald-800">{resource.course?.code || "General resource"} · {resource.type.replaceAll("_", " ")}</p>
              <h3 className="mt-2 font-semibold text-slate-900">{resource.title}</h3>
              <p className="mt-2 text-xs text-slate-600">{resource.reason}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
