"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PeerNavbar from "@/components/PeerNavbar";



export default function QuestionDetailsPage({ params }) {
  const { id: questionId } = use(params);

  const router = useRouter();

  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedBody, setEditedBody] = useState("");
  const [updatingQuestion, setUpdatingQuestion] = useState(false);
  const [deletingQuestion, setDeletingQuestion] = useState(false);
  const [questionActionError, setQuestionActionError] = useState("");

  const [question, setQuestion] = useState(null);
  const [answerText, setAnswerText] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [answerError, setAnswerError] = useState("");
  const [editingAnswerId, setEditingAnswerId] = useState(null);
  const [editedAnswerBody, setEditedAnswerBody] = useState("");
  const [updatingAnswer, setUpdatingAnswer] = useState(false);
  const [answerActionError, setAnswerActionError] = useState("");
  const [user, setUser] = useState(null);

  useEffect(() => {
    checkAuth();
    fetchQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]);

  async function checkAuth() {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "same-origin",
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.user || data);
      }
    } catch (err) {
      console.error("Authentication check failed:", err);
    }
  }

  async function fetchQuestion() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`/api/questions/${questionId}`, {
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load question.");
      }

      setQuestion(data.question || data);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateQuestion(e) {
    e.preventDefault();
    setQuestionActionError("");

    if (!editedTitle.trim() || !editedBody.trim()) {
      setQuestionActionError("Title and body cannot be empty.");
      return;
    }

    try {
      setUpdatingQuestion(true);

      const response = await fetch(`/api/questions/${questionId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          title: editedTitle.trim(),
          body: editedBody.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update question.");
      }

      setQuestion(data.question);
      setIsEditingQuestion(false);
    } catch (err) {
      setQuestionActionError(err.message || "Something went wrong.");
    } finally {
      setUpdatingQuestion(false);
    }
  }

  async function handleDeleteQuestion() {
    const confirmed = window.confirm(
      "Are you sure you want to delete this question? All its answers will also be deleted."
    );

    if (!confirmed) return;

    try {
      setDeletingQuestion(true);
      setQuestionActionError("");

      const response = await fetch(`/api/questions/${questionId}`, {
        method: "DELETE",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete question.");
      }

      router.push("/discussions");
      router.refresh();
    } catch (err) {
      setQuestionActionError(err.message || "Something went wrong.");
      setDeletingQuestion(false);
    }
  }

  async function handleSubmitAnswer(e) {
    e.preventDefault();
    setAnswerError("");

    if (!answerText.trim()) {
      setAnswerError("Please write an answer before submitting.");
      return;
    }

    try {
      setSubmitting(true);

      const response = await fetch(
        `/api/questions/${questionId}/answers`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({ body: answerText.trim() }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to submit answer.");
      }

      setAnswerText("");
      await fetchQuestion();
    } catch (err) {
      setAnswerError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateAnswer(e, answerId) {
    e.preventDefault();
    setAnswerActionError("");

    if (!editedAnswerBody.trim()) {
      setAnswerActionError("Answer cannot be empty.");
      return;
    }

    try {
      setUpdatingAnswer(true);

      const response = await fetch(
        `/api/questions/${questionId}/answers/${answerId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({
            body: editedAnswerBody.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update answer.");
      }

      setEditingAnswerId(null);
      setEditedAnswerBody("");
      await fetchQuestion();
    } catch (err) {
      setAnswerActionError(err.message || "Something went wrong.");
    } finally {
      setUpdatingAnswer(false);
    }
  }

  async function handleDeleteAnswer(answerId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this answer?"
    );

    if (!confirmed) return;

    try {
      setAnswerActionError("");

      const response = await fetch(
        `/api/questions/${questionId}/answers/${answerId}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete answer.");
      }

      await fetchQuestion();
    } catch (err) {
      setAnswerActionError(err.message || "Something went wrong.");
    }
  }

  function formatDate(date) {
    if (!date) return "";

    return new Date(date).toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f2eb]">
        <PeerNavbar user={user} />
        <div className="flex min-h-[60vh] items-center justify-center">
          <p className="text-gray-500">Loading question...</p>
        </div>
      </main>
    );
  }

  if (error || !question) {
    return (
      <main className="min-h-screen bg-[#f4f2eb]">
        <PeerNavbar user={user} />
        <div className="mx-auto max-w-3xl px-6 py-16">
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-gray-800">
              Question not found
            </h2>
            <p className="mt-2 text-gray-500">
              {error || "This question may have been removed."}
            </p>
            <Link
              href="/discussions"
              className="mt-6 inline-block rounded-lg bg-emerald-800 px-5 py-2.5 text-white hover:bg-emerald-900"
            >
              Back to Discussions
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const answers = question.answers || [];

  return (
    <main className="min-h-screen bg-[#f4f2eb]">
      <PeerNavbar user={user} />

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Link
          href="/discussions"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-emerald-800 hover:text-emerald-950"
        >
          ← Back to Discussions
        </Link>

        {/* Question */}
        <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
              {question.course?.code || "Course"}
            </span>

            {question.course?.name && (
              <span className="text-sm text-gray-500">
                {question.course.name}
              </span>
            )}
          </div>

          {user?.id === question.authorId && !isEditingQuestion && (
            <div className="mb-5 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditedTitle(question.title);
                  setEditedBody(question.body);
                  setQuestionActionError("");
                  setIsEditingQuestion(true);
                }}
                className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
              >
                Edit Question
              </button>

              <button
                type="button"
                onClick={handleDeleteQuestion}
                disabled={deletingQuestion}
                className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                {deletingQuestion ? "Deleting..." : "Delete Question"}
              </button>
            </div>
          )}

          {isEditingQuestion ? (
            <form onSubmit={handleUpdateQuestion} className="mt-5 space-y-4">
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                placeholder="Question title"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-gray-800 outline-none focus:border-emerald-700"
              />

              <textarea
                value={editedBody}
                onChange={(e) => setEditedBody(e.target.value)}
                placeholder="Question details"
                rows={6}
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-gray-800 outline-none focus:border-emerald-700"
              />

              {questionActionError && (
                <p className="text-sm text-red-600">{questionActionError}</p>
              )}

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={updatingQuestion}
                  className="rounded-lg bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {updatingQuestion ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsEditingQuestion(false);
                    setQuestionActionError("");
                  }}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <h1 className="text-2xl font-bold leading-snug text-gray-900 sm:text-3xl">
                {question.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-500">
                <span>
                  Asked by{" "}
                  <span className="font-medium text-gray-700">
                    {question.author?.name || "Student"}
                  </span>
                </span>
                <span>·</span>
                <span>{formatDate(question.createdAt)}</span>
              </div>

              <div className="mt-7 whitespace-pre-wrap text-base leading-8 text-gray-700">
                {question.body}
              </div>

              {questionActionError && (
                <p className="mt-3 text-sm text-red-600">{questionActionError}</p>
              )}
            </>
          )}

          <div className="mt-8 border-t border-gray-100 pt-5 text-sm font-medium text-gray-500">
            {answers.length} {answers.length === 1 ? "Answer" : "Answers"}
          </div>
        </section>

        {/* Answers */}
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold text-gray-900">
            Answers
          </h2>

          {answers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-10 text-center">
              <p className="font-medium text-gray-700">
                No answers yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Be the first to help answer this question.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {answers.map((answer) => (
                <article
                  key={answer.id}
                  className="rounded-2xl bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-gray-800">
                      {answer.author?.name || "Student"}
                    </p>

                    <span className="text-xs text-gray-400">
                      {formatDate(answer.createdAt)}
                    </span>
                  </div>

                  {user?.id === answer.authorId && editingAnswerId !== answer.id && (
                    <div className="mt-3 flex gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAnswerId(answer.id);
                          setEditedAnswerBody(answer.body);
                          setAnswerActionError("");
                        }}
                        className="text-sm font-medium text-emerald-800 hover:text-emerald-950"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteAnswer(answer.id)}
                        className="text-sm font-medium text-red-600 hover:text-red-800"
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {editingAnswerId === answer.id ? (
                    <form
                      onSubmit={(e) => handleUpdateAnswer(e, answer.id)}
                      className="mt-4 space-y-3"
                    >
                      <textarea
                        value={editedAnswerBody}
                        onChange={(e) => setEditedAnswerBody(e.target.value)}
                        rows={4}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-gray-800 outline-none focus:border-emerald-700"
                      />

                      {answerActionError && (
                        <p className="text-sm text-red-600">{answerActionError}</p>
                      )}

                      <div className="flex gap-3">
                        <button
                          type="submit"
                          disabled={updatingAnswer}
                          className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                        >
                          {updatingAnswer ? "Saving..." : "Save Changes"}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingAnswerId(null);
                            setEditedAnswerBody("");
                            setAnswerActionError("");
                          }}
                          className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-4 whitespace-pre-wrap leading-7 text-gray-700">
                      {answer.body}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
          {answerActionError && !editingAnswerId && (
            <p className="mt-3 text-sm text-red-600">{answerActionError}</p>
          )}
        </section>

        {/* Submit Answer */}
        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-gray-900">
            Write an Answer
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Share your knowledge and help another student.
          </p>

          <form onSubmit={handleSubmitAnswer} className="mt-5">
            <textarea
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Write your answer here..."
              rows={5}
              className="w-full rounded-xl border border-gray-200 bg-[#fafaf8] px-4 py-3 text-gray-800 outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
            />

            {answerError && (
              <p className="mt-2 text-sm text-red-600">
                {answerError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 rounded-lg bg-emerald-800 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Answer"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}