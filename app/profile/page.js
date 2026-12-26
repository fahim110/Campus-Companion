"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PeerNavbar from "@/components/PeerNavbar";
import UserAvatar from "@/components/UserAvatar";
import { uploadPresigned as uploadToBlob } from "@vercel/blob/client";

const fields = [
  ["name", "Full name", "text"],
  ["studentId", "Student ID", "text"],
  ["department", "Department", "text"],
];

export default function StudentProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: "", studentId: "", department: "", bio: "", interests: "", avatarUrl: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!message || error) return undefined;
    const timeout = window.setTimeout(() => setMessage(""), 4000);
    return () => window.clearTimeout(timeout);
  }, [message, error]);

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (response.status === 401) { router.replace("/"); return; }
      if (!response.ok) throw new Error(data.message || "Unable to load profile.");
      setProfile(data.profile);
      setForm(Object.fromEntries(["name", "studentId", "department", "bio", "interests", "avatarUrl"].map((key) => [key, data.profile[key] || ""])));
    }).catch((e) => { setError(true); setMessage(e.message); }).finally(() => setLoading(false));
  }, [router]);

  async function save(event) {
    event.preventDefault(); setSaving(true); setMessage(""); setError(false);
    try {
      const { avatarUrl, ...profileFields } = form;
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profileFields) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save profile.");
      setProfile(data.profile); setError(false); setMessage("Profile saved successfully.");
    } catch (e) { setError(true); setMessage(e.message); }
    finally { setSaving(false); }
  }

  async function uploadPhoto(event) {
    const image = event.target.files?.[0];
    if (!image) return;
    setMessage(""); setError(false);
    try {
      let response;
      if (process.env.NODE_ENV === "development") {
        const upload = new FormData(); upload.set("image", image);
        response = await fetch("/api/profile", { method: "POST", body: upload });
      } else {
        if (!profile?.id) throw new Error("Your profile is still loading. Try again in a moment.");
        const blob = await uploadToBlob(`profiles/${profile.id}/${image.name}`, image, {
          access: "private",
          handleUploadUrl: "/api/uploads",
          clientPayload: JSON.stringify({ purpose: "profile", userId: profile.id }),
        });
        response = await fetch("/api/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blobUrl: blob.url }),
        });
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Unable to upload photo.");
      setForm((current) => ({ ...current, avatarUrl: data.avatarUrl }));
      setProfile((current) => ({ ...current, avatarUrl: data.avatarUrl }));
      setMessage("Profile photo uploaded.");
    } catch (e) { setError(true); setMessage(e.message); }
    event.target.value = "";
  }

  return <main className="min-h-screen bg-[#f4f2eb] text-[#303831]"><PeerNavbar profileHref="/profile" />
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-7"><p className="text-sm font-semibold uppercase tracking-wide text-[#54715f]">Student account</p><h1 className="mt-2 text-3xl font-bold">My profile</h1><p className="mt-2 text-sm text-gray-600">Manage the details shown across Campus Companion.</p></div>
      {message && <p role="status" className={`mb-5 rounded-lg p-3 text-sm ${error ? "bg-red-50 text-red-700" : "bg-green-50 text-green-800"}`}>{message}</p>}
      {loading ? <p>Loading profile…</p> : profile && <form onSubmit={save} className="rounded-2xl border border-[#e5e5dc] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 flex items-center gap-4"><UserAvatar name={form.name} src={form.avatarUrl} alt="Profile" className="h-16 w-16 text-xl" /><div><p className="font-semibold">{form.name || "Student"}</p><p className="text-sm text-gray-500">{profile.email}</p><label className="mt-2 inline-block cursor-pointer text-sm font-semibold text-[#285d49]">Upload photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={uploadPhoto} className="sr-only" /></label><span className="ml-2 text-xs text-gray-500">JPG, PNG, WEBP or GIF, up to 5 MB</span></div></div>
        <div className="grid gap-5 sm:grid-cols-2">{fields.map(([key, label, type]) => <label key={key} className="text-sm font-medium">{label}<input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} maxLength={key === "avatarUrl" ? 500 : 100} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>)}
          <label className="text-sm font-medium sm:col-span-2">About me<textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={4} maxLength={10000} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
          <label className="text-sm font-medium sm:col-span-2">Interests<textarea value={form.interests} onChange={(e) => setForm({ ...form, interests: e.target.value })} rows={3} maxLength={10000} placeholder="Separate interests with commas" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>
          <label className="text-sm font-medium">Email<input value={profile.email} readOnly className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-gray-500" /></label>
        </div><div className="mt-7 flex justify-end"><button disabled={saving} className="rounded-lg bg-[#285d49] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save profile"}</button></div>
      </form>}
    </section>
  </main>;
}
