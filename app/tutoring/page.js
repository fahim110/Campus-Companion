"use client";
import PeerNavbar from "@/components/PeerNavbar";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/UserAvatar";


// Input Styling
const inputClass =
  "w-full rounded-xl border border-[#dedfd4] bg-white px-4 py-3 text-sm text-[#343a34] outline-none focus:border-[#285d49] focus:ring-2 focus:ring-[#285d49]/10";

// Tutor Card
function TutorCard({ tutor }) {
  const name = tutor.user.name;
  const initials = name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();
  const subjects = (tutor.subjects || "").split(",").map(s => s.trim()).filter(Boolean);
  const courses = (tutor.courses || "").split(",").map(c => c.trim()).filter(Boolean);

  return (
    <article className="flex h-full min-h-[450px] flex-col rounded-2xl border border-[#e1e2d9] bg-white p-5 transition hover:-translate-y-1 hover:shadow-lg">

      {/* Tutor Profile */}
      <div className="flex min-h-[82px] items-start gap-4">
        <UserAvatar name={name} src={tutor.user.avatarUrl} alt={name} className="h-14 w-14 text-lg" />

        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-1 min-h-6 break-words font-semibold text-[#28332c]" title={name}>{name}</h2>
          <p className="mt-1 line-clamp-1 min-h-4 text-xs text-[#858980]" title={tutor.major || "Student"}>
            {tutor.yearOfStudy
              ? tutor.yearOfStudy[0] + tutor.yearOfStudy.slice(1).toLowerCase()
              : "Student"}
            {tutor.major && ` · ${tutor.major}`}
          </p>
          {tutor.universityName ? (
            <p className="mt-1 line-clamp-1 min-h-4 text-xs text-[#858980]" title={tutor.universityName}>{tutor.universityName}</p>
          ) : <p className="mt-1 min-h-4" />}
        </div>
      </div>

      {/* Tutor Rating & Sessions */}
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-2 text-xs">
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
            {tutor.totalReviews > 0
              ? tutor.averageRating.toFixed(1)
              : "New"}
          </span>
        </div>

        <span className="text-[#858980]">
          ({tutor.totalReviews} reviews)
        </span>

        <span className="text-[#b0b4aa]">·</span>

        <span className="text-[#858980]">
          {tutor.totalSessions} sessions
        </span>
      </div>

      {/* Tutor Subjects */}
      <div className="mt-5 flex min-h-8 flex-wrap content-start gap-2">
        {subjects.slice(0, 4).map((subject) => (
          <span key={subject} className="rounded-full py-1 pr-3 text-xs text-[#62685e]">
            {subject}
          </span>
        ))}
      </div>

      {/* Tutor Courses */}
      {courses.length > 0 ? (
        <p className="mt-3 line-clamp-1 min-h-4 text-xs text-[#858980]" title={courses.join(", ")}>Courses: {courses.join(", ")}</p>
      ) : <div className="mt-3 min-h-4" />}

      {/* Tutor Introduction */}
      <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-6 text-[#858980]">
        {tutor.introduction || tutor.expertise || "Ready to help fellow students learn."}
      </p>

      {/* Meeting Formats */}
      <div className="mt-4 flex flex-wrap gap-3 text-xs text-[#426b55]">
        {tutor.offersOnline && <span>● Online</span>}
        {tutor.offersInPerson && <span>● In person</span>}
      </div>

      {/* Tutor Availability */}
      <p className="mt-3 line-clamp-1 min-h-4 text-xs text-[#777d73]" title={tutor.availability || "Availability not specified"}>{tutor.availability ? `◷ ${tutor.availability}` : ""}</p>

      {/* View Profile Link */}
      <div className="mt-auto flex justify-end border-t border-[#e8e9e1] pt-4">
        <Link href={`/tutoring/${tutor.id}`} className="text-sm font-semibold text-[#285d49] hover:text-[#193e30]">
          View profile →
        </Link>
      </div>
    </article>
  );
}

// Main Find Tutor Page
export default function FindTutorPage() {

  // State Variables
  const [tutors, setTutors] = useState([]);
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [course, setCourse] = useState("");
  const [availability, setAvailability] = useState("");
  const [meetingFormat, setMeetingFormat] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load Tutors
  const loadTutors = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ page: "1", limit: "24" });

      if (search.trim()) params.set("search", search.trim());
      if (subject.trim()) params.set("subject", subject.trim());
      if (course.trim()) params.set("course", course.trim());
      if (availability.trim()) params.set("availability", availability.trim());
      if (meetingFormat) params.set("meetingFormat", meetingFormat);

      const response = await fetch(`/api/tutors?${params}`, {
        credentials: "same-origin",
        cache: "no-store",
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to retrieve tutors.");

      let allTutors = data.tutors || [];

      for (let page = 2; page <= data.pagination.totalPages; page++) {
        params.set("page", String(page));

        const nextResponse = await fetch(`/api/tutors?${params}`, {
          credentials: "same-origin",
          cache: "no-store",
        });

        const nextData = await nextResponse.json();
        if (!nextResponse.ok) throw new Error("Unable to retrieve all tutors.");

        allTutors = allTutors.concat(nextData.tutors || []);
      }

      setTutors(allTutors);
    } catch (err) {
      setError(err.message);
      setTutors([]);
    } finally {
      setLoading(false);
    }
  }, [search, subject, course, availability, meetingFormat]);

  // Load Tutors When Filters Change
  useEffect(() => {
    loadTutors();
  }, [loadTutors]);

  // Reset Filters
  function resetFilters() {
    setSearch("");
    setSubject("");
    setCourse("");
    setAvailability("");
    setMeetingFormat("");
  }

  return (
    <main className="min-h-screen bg-[#f0f0e6] text-[#303831]">
        {/* Navigation Bar */}
        <PeerNavbar />

        {/* Find Tutor Content */}
        <section className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-10">

        {/* Search Bar */}
        <form onSubmit={(e) => { e.preventDefault(); loadTutors(); }} className="mb-7 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-xl text-[#858980]">⌕</span>
            <input
              className={`${inputClass} rounded-full py-4 pl-12`}
              placeholder="Search a subject, course, or tutor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" disabled={loading} className="rounded-full bg-[#285d49] px-8 py-4 text-sm font-semibold text-white hover:bg-[#1d4837] disabled:opacity-60">
            Search tutors
          </button>
        </form>

        <div className="grid items-start gap-7 lg:grid-cols-[220px_minmax(0,1fr)]">

          {/* Filter Sidebar */}
          <aside className="rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Filters</h2>
              <button type="button" onClick={resetFilters} className="text-xs font-medium text-[#426b55] hover:underline">
                Reset all
              </button>
            </div>

            {/* Filter Options */}
            <form onSubmit={(e) => { e.preventDefault(); loadTutors(); }} className="mt-6 space-y-5">
              <label className="block text-sm font-medium">
                Subject
                <input className={`${inputClass} mt-2`} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Mathematics" />
              </label>

              <label className="block text-sm font-medium">
                Course
                <input className={`${inputClass} mt-2`} value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. CSE370" />
              </label>

              <label className="block text-sm font-medium">
                Meeting format
                <select className={`${inputClass} mt-2`} value={meetingFormat} onChange={(e) => setMeetingFormat(e.target.value)}>
                  <option value="">Any format</option>
                  <option value="IN_PERSON">In person</option>
                  <option value="ONLINE">Online</option>
                </select>
              </label>

              <label className="block text-sm font-medium">
                Availability
                <input className={`${inputClass} mt-2`} value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="e.g. Monday" />
              </label>

              <button type="submit" className="w-full rounded-xl bg-[#285d49] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1d4837]">
                Apply filters
              </button>
            </form>
          </aside>

          {/* Tutor Results */}
          <section>

            {/* Loading Message */}
            {loading && (
              <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#777d73]">
                Finding tutors...
              </div>
            )}

            {/* Error Message */}
            {!loading && error && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                {error}
                <button onClick={loadTutors} className="ml-2 font-semibold underline">
                  Try again
                </button>
              </div>
            )}

            {/* No Tutors Found */}
            {!loading && !error && tutors.length === 0 && (
              <div className="rounded-2xl bg-white p-10 text-center">
                <h3 className="font-semibold">No tutors found</h3>
                <p className="mt-2 text-sm text-[#858980]">Try changing your search or filters.</p>
                <button onClick={resetFilters} className="mt-4 text-sm font-semibold text-[#285d49] hover:underline">
                  Clear filters
                </button>
              </div>
            )}

            {/* Tutor Cards */}
            {!loading && !error && tutors.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {tutors.map((tutor) => (
                  <TutorCard key={tutor.id} tutor={tutor} />
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
