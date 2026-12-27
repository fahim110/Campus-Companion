
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PeerNavbar from "@/components/PeerNavbar";
import UserAvatar from "@/components/UserAvatar";

const initialForm = {
  universityName: "", major: "", yearOfStudy: "", contactNumber: "",
  subjects: "", courses: "", expertise: "", experience: "",
  introduction: "", languages: "", availability: "",
  offersOnline: false, offersInPerson: false, emailNotifications: true,
};

const inputStyle = "w-full rounded-lg border border-[#deded5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#285d49] resize-none";
const labelStyle = "mb-2 block text-xs font-semibold text-[#303831]";

const academicFields = [
  ["universityName", "University name", "BRAC University"],
  ["major", "Major", "Computer Science and Engineering"],
  ["contactNumber", "Contact number", "Your contact number"],
];

const teachingFields = [
  ["subjects", "Subjects", "e.g. Programming, Mathematics"],
  ["courses", "Courses", "e.g. CSE110, CSE111"],
  ["expertise", "Areas of expertise", "Describe what you can teach...", true],
  ["experience", "Teaching experience", "Describe your experience...", true],
  ["introduction", "Introduction", "Tell students about yourself...", true],
  ["languages", "Languages", "e.g. English, Bangla"],
];

const years = ["FRESHMAN", "SOPHOMORE", "JUNIOR", "SENIOR", "GRADUATE", "OTHER"];

// Main My Tutor Profile Page
export default function MyTutorProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [user, setUser] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [ratingSummary, setRatingSummary] = useState({
    averageRating: 0,
    totalRatings: 0,
    totalSessions: 0,
  });

  // Load Profile
  useEffect(() => {
    async function loadData() {
      try {
        const [profileRes, userRes] = await Promise.all([
          fetch("/api/tutors/me", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
        ]);

        const userData = await userRes.json();
        if (userRes.ok) setUser(userData.user);

        const data = await profileRes.json();
        if (!profileRes.ok && profileRes.status !== 404)
          throw new Error(data.error || "Unable to load profile.");

        if (profileRes.ok) {
          setProfile(data);
          setForm({ ...initialForm, ...data, yearOfStudy: data.yearOfStudy || "" });

          // Load tutor rating statistics
          try {
            const ratingsResponse = await fetch(
              `/api/tutors/${data.id}/ratings`,
              { cache: "no-store" }
            );

            if (ratingsResponse.ok) {
              const ratingsData = await ratingsResponse.json();

              setRatingSummary({
                averageRating: ratingsData.summary?.averageRating || 0,
                totalRatings: ratingsData.summary?.totalRatings || 0,
                totalSessions: ratingsData.summary?.totalSessions || 0,
              });
            }
          } catch (ratingError) {
            console.error("Failed to load tutor ratings:", ratingError);
          }
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Form Changes
  function handleChange(e) {
    const { name, value, checked, type } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  // Save Profile
  async function saveData() {
    const response = await fetch(profile ? `/api/tutors/${profile.id}` : "/api/tutors", {
      method: profile ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to save profile.");

    setProfile(data.tutor);
    setForm({ ...initialForm, ...data.tutor, yearOfStudy: data.tutor.yearOfStudy || "" });
    return data.tutor;
  }

  // Save and Exit
  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await saveData();
      router.push("/tutoring");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Publish Profile
  async function handlePublish() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const saved = await saveData();
      const response = await fetch(`/api/tutors/${saved.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "PUBLISHED" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to publish profile.");
      setProfile(data.tutor);
      setMessage("Your tutor profile is now published.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // Unpublish Profile
  async function handleUnpublish() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/tutors/${profile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DRAFT" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to unpublish profile.");
      setProfile(data.tutor);
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const name = user?.name || profile?.user?.name || "Your Name";
  const firstName = name.split(" ")[0] || "";
  const lastName = name.split(" ").slice(1).join(" ");
  const subjects = form.subjects.split(",").map((s) => s.trim()).filter(Boolean);

  // Reusable Form Field
  function renderField([field, label, placeholder, multiline]) {
    return (
      <div key={field} className={multiline ? "sm:col-span-2" : ""}>
        <label className={labelStyle}>
          {label}{["universityName", "major", "subjects", "courses", "expertise", "experience", "introduction"].includes(field) && " *"}
        </label>
        {multiline ? (
          <textarea name={field} value={form[field] || ""} onChange={handleChange} placeholder={placeholder} rows={2} className={inputStyle} />
        ) : (
          <input name={field} value={form[field] || ""} onChange={handleChange} placeholder={placeholder} className={inputStyle} />
        )}
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#f0f0e6] text-[#303831]">
      <PeerNavbar />
      <section className="mx-auto max-w-[1540px] px-5 py-8 sm:px-8 lg:px-10">

        {/* Introduction */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.15em] text-[#285d49]">SHARE WHAT YOU KNOW</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#26332c]">You know more than you think.</h1>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-[10px] text-gray-600">
            {profile?.status === "PUBLISHED" ? "Published" : "Draft · Only visible to you"}
          </span>
        </div>

        {message && <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
        {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-sm text-gray-500">Loading profile...</div>
        ) : (
          <form onSubmit={handleSave}>
            <div className="grid items-start gap-7 lg:grid-cols-[2fr_1fr]">

              {/* Left Column */}
              <div className="rounded-2xl border border-[#e5e5dc] bg-white p-6 sm:p-8">

                {/* Section 1 */}
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9f0e8] text-xs font-semibold text-[#285d49]">1</span>
                  <h2 className="text-sm font-bold">Start with you</h2>
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className={labelStyle}>First name</label>
                    <input value={firstName} readOnly className={`${inputStyle} bg-gray-50`} />
                  </div>
                  <div>
                    <label className={labelStyle}>Last name</label>
                    <input value={lastName} readOnly className={`${inputStyle} bg-gray-50`} />
                  </div>
                  <div>
                    <label className={labelStyle}>Email</label>
                    <input value={user?.email || ""} readOnly className={`${inputStyle} bg-gray-50`} />
                  </div>
                  {academicFields.map(renderField)}
                  <div>
                    <label className={labelStyle}>Year of study *</label>
                    <select name="yearOfStudy" value={form.yearOfStudy || ""} onChange={handleChange} className={inputStyle}>
                      <option value="">Select year</option>
                      {years.map((year) => <option key={year} value={year}>{year.charAt(0) + year.slice(1).toLowerCase()}</option>)}
                    </select>
                  </div>
                </div>

                <hr className="my-6 border-[#e5e5dc]" />

                {/* Section 2 */}
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9f0e8] text-xs font-semibold text-[#285d49]">2</span>
                  <div>
                    <h2 className="text-sm font-bold">What can you help with?</h2>
                    <p className="text-[11px] text-gray-400">Choose your strengths. You don't need to know everything.</p>
                  </div>
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {teachingFields.map(renderField)}
                </div>

                <hr className="my-6 border-[#e5e5dc]" />

                {/* Section 3 */}
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9f0e8] text-xs font-semibold text-[#285d49]">3</span>
                  <div>
                    <h2 className="text-sm font-bold">When can you help?</h2>
                    <p className="text-[11px] text-gray-400">Set your availability and preferred meeting format.</p>
                  </div>
                </div>

                <div className="mt-6">
                  <label className={labelStyle}>Availability *</label>
                  <textarea name="availability" value={form.availability} onChange={handleChange} rows={2} placeholder="e.g. Monday and Wednesday, 3–6 PM" className={inputStyle} />
                </div>

                <div className="mt-5">
                  <label className={labelStyle}>Meeting formats *</label>
                  <div className="flex flex-wrap gap-6 text-sm">
                    {["offersOnline", "offersInPerson"].map((field, i) => (
                      <label key={field} className="flex items-center gap-2">
                        <input type="checkbox" name={field} checked={form[field]} onChange={handleChange} className="accent-[#285d49]" />
                        {i === 0 ? "Online" : "In-person"}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <aside className="space-y-4 lg:sticky lg:top-20">
                <h2 className="px-1 text-[10px] font-bold text-gray-500">YOUR DIRECTORY PREVIEW</h2>

                {/* Live Preview */}
                <div className="rounded-2xl border border-[#e5e5dc] bg-white p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e9eee8] font-semibold text-[#285d49]">
                      <UserAvatar name={name} src={user?.avatarUrl} className="h-full w-full text-sm" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold">{name}</h3>
                      <p className="text-[11px] text-gray-500">
                        {form.yearOfStudy ? form.yearOfStudy.toLowerCase() : "Student"} · {form.major || "Your major"}
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-[#e9f0e8] px-2 py-1 text-[9px] text-[#285d49]">New peer tutor</span>
                    </div>
                  </div>

                  {/* Tutor Rating & Sessions */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#C49A3A"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z" />
                      </svg>

                      <span className="font-semibold text-[#303831]">
                        {ratingSummary.totalRatings > 0
                          ? ratingSummary.averageRating.toFixed(1)
                          : "New"}
                      </span>
                    </div>

                    <span className="text-[#858980]">
                      ({ratingSummary.totalRatings} reviews)
                    </span>

                    <span className="text-[#b0b4aa]">·</span>

                    <span className="text-[#858980]">
                      {ratingSummary.totalSessions} sessions
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {subjects.length ? subjects.map((subject) => (
                      <span key={subject} className="rounded-full bg-[#f0f0e6] px-3 py-1 text-[10px] text-[#53645a]">{subject}</span>
                    )) : <span className="text-xs text-gray-400">Your subjects will appear here.</span>}
                  </div>

                  <p className="mt-4 text-xs leading-5 text-gray-500">{form.introduction || "Your introduction will appear here."}</p>
                  <hr className="my-4 border-[#e5e5dc]" />
                  <p className="text-xs text-[#54715f]">{form.availability || "Your availability"}</p>
                  <p className="mt-4 text-[11px] font-semibold">
                    {form.offersOnline && form.offersInPerson ? "Online · In-person" : form.offersOnline ? "Online" : form.offersInPerson ? "In-person" : "Meeting format"}
                  </p>
                </div>

                <p className="text-[11px] leading-5 text-[#54715f]">Get an email for every new tutoring request.</p>
              </aside>
            </div>

            {/* Actions */}
            <div className="mt-7 flex flex-wrap justify-end gap-3">
              <button type="submit" disabled={saving} className="rounded-lg border border-[#d8ddd5] bg-white px-5 py-3 text-xs font-semibold text-[#285d49] hover:bg-gray-50 disabled:opacity-50">
                Save & exit
              </button>
              {profile?.status === "PUBLISHED" ? (
                <button type="button" disabled={saving} onClick={handleUnpublish} className="rounded-lg border border-[#285d49] px-5 py-3 text-xs font-semibold text-[#285d49] disabled:opacity-50">
                  Unpublish profile
                </button>
              ) : (
                <button type="button" disabled={saving} onClick={handlePublish} className="rounded-lg bg-[#285d49] px-5 py-3 text-xs font-semibold text-white hover:bg-[#204b3b] disabled:opacity-50">
                  {saving ? "Saving..." : "Publish tutor profile"}
                </button>
              )}
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
