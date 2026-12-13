
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PeerNavbar from "@/components/PeerNavbar";

const initialRequest = {
  subject: "", course: "", description: "", preferredDate: "",
  preferredTime: "", durationMinutes: "60", meetingFormat: "ONLINE",
};

const inputStyle = "w-full rounded-xl border border-[#deded4] bg-white px-4 py-3 text-sm outline-none focus:border-[#285d49]";

const toArray = (value) => Array.isArray(value) ? value : typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];

export default function TutorDetailsPage({ params }) {
  const [tutor, setTutor] = useState(null);
  const [request, setRequest] = useState(initialRequest);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  // Load Tutor
  useEffect(() => {
    async function loadTutor() {
      try {
        const { id } = await params;
        const response = await fetch(`/api/tutors/${id}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load tutor profile.");

        setTutor(data);
        setRequest({ ...initialRequest, meetingFormat: data.offersOnline ? "ONLINE" : "IN_PERSON" });
      } catch (error) {
        setMessage(error.message);
      } finally {
        setLoading(false);
      }
    }
    loadTutor();
  }, [params]);

  // Update Request
  function handleChange(event) {
    setRequest((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  }

  // Submit Request
  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");

    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ...request, tutorId: tutor.id, durationMinutes: Number(request.durationMinutes) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to send request.");

      setMessage("Your tutoring request has been sent successfully.");
      setRequest({ ...initialRequest, meetingFormat: tutor.offersOnline ? "ONLINE" : "IN_PERSON" });
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return (
    <main className="min-h-screen bg-[#f0f0e6]">
      <PeerNavbar />
      <p className="py-20 text-center text-sm text-gray-500">Loading tutor profile...</p>
    </main>
  );

  if (!tutor) return (
    <main className="min-h-screen bg-[#f0f0e6]">
      <PeerNavbar />
      <div className="mx-auto max-w-3xl px-5 py-20 text-center">
        <h1 className="text-xl font-semibold text-[#285d49]">Tutor profile unavailable</h1>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <Link href="/tutoring" className="mt-6 inline-block text-sm font-semibold text-[#285d49] underline">
          Back to Find a Tutor
        </Link>
      </div>
    </main>
  );

  const user = tutor.user || {};
  const name = user.name || "Tutor";
  const initials = name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const subjects = toArray(tutor.subjects);
  const courses = toArray(tutor.courses);

  return (
    <main className="min-h-screen bg-[#f0f0e6] text-[#303831]">
      <PeerNavbar />

      <section className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8">
        <Link href="/tutoring" className="text-sm font-medium text-[#285d49] hover:underline">
          ← Back to Find a Tutor
        </Link>

        <div className="mt-6 grid gap-7 lg:grid-cols-[1.1fr_0.9fr]">
          {/* Tutor Information */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#e5e5dc] bg-white p-7">
              <div className="flex items-start gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#e8eee6] text-2xl font-semibold text-[#285d49]">
                  {initials}
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-[#285d49]">{name}</h1>
                  <p className="mt-1 text-sm text-gray-600">
                    {tutor.major || "Major not specified"}{tutor.universityName && ` · ${tutor.universityName}`}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">{tutor.yearOfStudy?.replaceAll("_", " ")}</p>
                </div>
              </div>

              <div className="mt-7">
                <h2 className="font-semibold">About Me</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-gray-600">
                  {tutor.introduction || "No introduction provided."}
                </p>
              </div>

              <div className="mt-6">
                <h2 className="font-semibold">Subjects</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {subjects.length ? subjects.map((item) => (
                    <span key={item} className="rounded-full bg-[#edf2ec] px-3 py-2 text-sm text-[#285d49]">{item}</span>
                  )) : <p className="text-sm text-gray-500">Not specified</p>}
                </div>
              </div>

              <div className="mt-6">
                <h2 className="font-semibold">Courses</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {courses.length ? courses.map((item) => (
                    <span key={item} className="rounded-full bg-[#f3f3ea] px-3 py-2 text-sm text-gray-700">{item}</span>
                  )) : <p className="text-sm text-gray-500">Not specified</p>}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5e5dc] bg-white p-7">
              <h2 className="text-lg font-semibold text-[#285d49]">Teaching Information</h2>

              {[
                ["Expertise", tutor.expertise],
                ["Experience", tutor.experience],
                ["Availability", tutor.availability],
                ["Languages", tutor.languages],
              ].map(([label, value]) => (
                <div key={label} className="mt-5">
                  <h3 className="text-sm font-semibold">{label}</h3>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-gray-600">
                    {toArray(value).join(", ") || "Not specified"}
                  </p>
                </div>
              ))}

              <div className="mt-6 border-t border-[#eeeeea] pt-5">
                <h3 className="text-sm font-semibold">Meeting Options</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {tutor.offersOnline && <span className="rounded-full bg-[#edf2ec] px-3 py-2 text-sm text-[#285d49]">Online</span>}
                  {tutor.offersInPerson && <span className="rounded-full bg-[#edf2ec] px-3 py-2 text-sm text-[#285d49]">In-person</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Tutoring Request Form */}
          <div className="h-fit rounded-2xl border border-[#e5e5dc] bg-white p-7">
            <h2 className="text-xl font-bold text-[#285d49]">Request a Tutoring Session</h2>
            <p className="mt-2 text-sm text-gray-500">Send {name} a request to arrange a tutoring session.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium">Subject</label>
                <select name="subject" value={request.subject} onChange={handleChange} required className={inputStyle}>
                  <option value="">Select a subject</option>
                  {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Course</label>
                <select name="course" value={request.course} onChange={handleChange} required className={inputStyle}>
                  <option value="">Select a course</option>
                  {courses.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Describe what you need help with</label>
                <textarea name="description" value={request.description} onChange={handleChange} required rows={4} placeholder="Tell the tutor about the topics you need help with..." className={inputStyle} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Preferred Date</label>
                <input type="date" name="preferredDate" value={request.preferredDate} onChange={handleChange} required min={new Date().toLocaleDateString("en-CA")} className={inputStyle} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Preferred Time</label>
                <input type="time" name="preferredTime" value={request.preferredTime} onChange={handleChange} required className={inputStyle} />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Session Duration</label>
                <select name="durationMinutes" value={request.durationMinutes} onChange={handleChange} className={inputStyle}>
                  {[30, 45, 60, 90, 120].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Meeting Format</label>
                <select name="meetingFormat" value={request.meetingFormat} onChange={handleChange} required className={inputStyle}>
                  {tutor.offersOnline && <option value="ONLINE">Online</option>}
                  {tutor.offersInPerson && <option value="IN_PERSON">In-person</option>}
                </select>
              </div>

              {message && <p className="rounded-xl bg-[#edf2ec] p-3 text-sm text-[#285d49]">{message}</p>}

              <button type="submit" disabled={submitting} className="w-full rounded-xl bg-[#285d49] px-5 py-3 font-semibold text-white transition hover:bg-[#1e4938] disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? "Sending Request..." : "Send Tutoring Request"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
