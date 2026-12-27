"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PeerNavbar from "@/components/PeerNavbar";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";

const buttonClass =
  "rounded-lg bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50";

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || data.message || "The request could not be completed."
    );
  }

  return data;
}

export default function DiscussionsPage() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [questions, setQuestions] = useState([]);
  const [courses, setCourses] = useState([]);

  const [selectedCourse, setSelectedCourse] = useState("");
  const [keyword, setKeyword] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    body: "",
    courseId: "",
  });

  // Check authentication and load courses
  useEffect(() => {
    async function initializePage() {
      try {
        const result = await apiRequest("/api/auth/me", {
          cache: "no-store",
        });

        setUser(result.user);

        const filterResult = await apiRequest("/api/resources/filters");

        setCourses(filterResult.courses || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setCheckingSession(false);
      }
    }

    initializePage();
  }, []);

  // Load questions
  const loadQuestions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (selectedCourse) {
        params.set("courseId", selectedCourse);
      }

      const query = params.toString();

      const result = await apiRequest(
        `/api/questions${query ? `?${query}` : ""}`,
        { cache: "no-store" }
      );

      setQuestions(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCourse]);

  useEffect(() => {
    if (user) {
      loadQuestions();
    }
  }, [user, loadQuestions]);

  // Create a question
  async function handleCreateQuestion(event) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setNotice("");

      const result = await apiRequest("/api/questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: form.title,
          body: form.body,
          courseId: Number(form.courseId),
        }),
      });

      setNotice(result.message || "Question created successfully.");

      setForm({
        title: "",
        body: "",
        courseId: "",
      });

      setShowForm(false);

      // Show the newly created question
      setSelectedCourse("");
      setKeyword("");

      await loadQuestions();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Client-side question search
  const filteredQuestions = questions.filter((question) => {
    const searchText = keyword.trim().toLowerCase();

    if (!searchText) return true;

    return (
      question.title.toLowerCase().includes(searchText) ||
      question.body.toLowerCase().includes(searchText) ||
      question.course?.code?.toLowerCase().includes(searchText)
    );
  });

  return (
    <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
      <PeerNavbar />

      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page heading */}
        <section className="mb-7">
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
            Campus Community
          </p>

          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Course Discussions
          </h1>

          <p className="mt-2 text-slate-600">
            Ask academic questions, share knowledge, and learn together.
          </p>
        </section>

        {/* Notifications */}
        {notice && (
          <div className="mb-5 rounded-lg bg-green-100 px-4 py-3 text-sm text-green-800">
            {notice}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-100 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Authentication */}
        {checkingSession ? (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            Checking your sign-in...
          </section>
        ) : !user ? (
          <section className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-semibold">
              Sign in to join discussions
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              You need to sign in before viewing or participating in course
              discussions.
            </p>

            <Link href="/" className={`${buttonClass} mt-5 inline-block`}>
              Go to Sign In
            </Link>
          </section>
        ) : (
          <>
            {/* Search and actions */}
            <section className="mb-6 rounded-2xl bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-semibold">
                    Academic Question Board
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Browse questions from your campus community.
                  </p>
                </div>

                {user.role === "STUDENT" && (
                  <button
                    type="button"
                    onClick={() => setShowForm(!showForm)}
                    className={buttonClass}
                  >
                    {showForm ? "Cancel" : "+ Ask a Question"}
                  </button>
                )}
              </div>

              {/* Create question form */}
              {showForm && user.role === "STUDENT" && (
                <form
                  onSubmit={handleCreateQuestion}
                  className="mt-6 space-y-4 border-t border-slate-100 pt-5"
                >
                  <h3 className="text-lg font-semibold">
                    Create a New Question
                  </h3>

                  <label className="block text-sm font-medium">
                    Course
                    <select
                      className={`${inputClass} mt-1`}
                      value={form.courseId}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          courseId: event.target.value,
                        })
                      }
                      required
                    >
                      <option value="">Select a course</option>

                      {courses.map((course) => (
                        <option key={course.id} value={course.id}>
                          {course.code} - {course.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-sm font-medium">
                    Question Title
                    <input
                      className={`${inputClass} mt-1`}
                      type="text"
                      placeholder="Enter a clear question title"
                      value={form.title}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          title: event.target.value,
                        })
                      }
                      maxLength={200}
                      required
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Question Details
                    <textarea
                      className={`${inputClass} mt-1`}
                      rows={5}
                      placeholder="Explain your question in detail..."
                      value={form.body}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          body: event.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting}
                      className={buttonClass}
                    >
                      {submitting ? "Publishing..." : "Publish Question"}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Filters */}
            <section className="mb-6 grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Search Questions
                <input
                  type="search"
                  className={`${inputClass} mt-1`}
                  placeholder="Search by title, content or course..."
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                />
              </label>

              <label className="block text-sm font-medium">
                Filter by Course
                <select
                  className={`${inputClass} mt-1`}
                  value={selectedCourse}
                  onChange={(event) =>
                    setSelectedCourse(event.target.value)
                  }
                >
                  <option value="">All Courses</option>

                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.code}
                    </option>
                  ))}
                </select>
              </label>
            </section>

            {/* Question list */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  Recent Questions
                </h2>

                <span className="text-sm text-slate-500">
                  {filteredQuestions.length} questions
                </span>
              </div>

              {loading ? (
                <div className="rounded-2xl bg-white p-10 text-center text-slate-500 shadow-sm">
                  Loading questions...
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
                  <h3 className="text-lg font-semibold">
                    No questions found
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    Try another search or ask the first question for this course.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {filteredQuestions.map((question) => (
                    <article
                      key={question.id}
                      className="flex h-full min-h-64 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md sm:p-6"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                          {question.course?.code || "General"}
                        </span>

                        <span className="text-xs text-slate-400">
                          {new Date(question.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <Link
                        href={`/discussions/${question.id}`}
                        className="mt-3 block text-lg font-semibold leading-snug hover:text-emerald-800"
                      >
                        {question.title}
                      </Link>

                      <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm leading-6 text-slate-600">
                        {question.body}
                      </p>

                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <div className="text-sm text-slate-500">
                          Asked by{" "}
                          <span className="font-medium text-slate-700">
                            {question.author?.name || "Student"}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium text-slate-500">
                            {question._count?.answers || 0} Answers
                          </span>

                          <Link
                            href={`/discussions/${question.id}`}
                            className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                          >
                            View Discussion →
                          </Link>
                        </div>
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
