"use client";

import Link from "next/link";
import Image from "next/image";
import PdfViewer from "@/components/pdf-viewer";
import PptxViewer from "@/components/pptx-viewer";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { ...options, credentials: "same-origin", cache: "no-store" });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Could not load this resource.");
  return body;
}

export default function ResourceDetailsPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f4f2eb] p-6 text-slate-700">Loading resource…</main>}>
      <ResourceDetailsContent />
    </Suspense>
  );
}

function ResourceDetailsContent() {
  const { id } = useParams();
  const [resource, setResource] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");
  const [feedback, setFeedback] = useState([]);
  const [myFeedback, setMyFeedback] = useState(null);
  const [averageRating, setAverageRating] = useState(null);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    Promise.all([
      apiRequest(`/api/resources/${id}`),
      apiRequest(`/api/resources/${id}/bookmark`),
      apiRequest(`/api/resources/${id}/feedback`),
      apiRequest("/api/auth/me"),
    ])
      .then(([resourceResult, bookmarkResult, feedbackResult, userResult]) => {
        if (isCurrent) {
          setResource(resourceResult.resource);
          setCurrentUserId(userResult.user.id);
          setIsBookmarked(bookmarkResult.bookmarked);
          setFeedback(feedbackResult.feedback);
          setMyFeedback(feedbackResult.myFeedback);
          setAverageRating(feedbackResult.averageRating);
          setFeedbackCount(feedbackResult.feedbackCount);
          setRating(feedbackResult.myFeedback?.rating ?? 0);
          setComment(feedbackResult.myFeedback?.comment ?? "");
          if (userResult.user.role === "STUDENT" && resourceResult.resource.uploader.id !== userResult.user.id) {
            fetch(`/api/resources/${id}/view`, { method: "POST", credentials: "same-origin" }).catch(() => {});
          }
        }
      })
      .catch((loadError) => {
        if (isCurrent) setError(loadError.message);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [id]);

  async function toggleBookmark() {
    setBookmarkBusy(true);
    setBookmarkMessage("");
    try {
      const result = await apiRequest(`/api/resources/${id}/bookmark`, {
        method: isBookmarked ? "DELETE" : "POST",
      });
      setIsBookmarked(result.bookmarked);
      setBookmarkMessage(result.bookmarked ? "Saved to My Resources." : "Removed from saved resources.");
    } catch (bookmarkError) {
      setBookmarkMessage(bookmarkError.message);
    } finally {
      setBookmarkBusy(false);
    }
  }

  async function submitFeedback(event) {
    event.preventDefault();
    setFeedbackBusy(true);
    setFeedbackMessage("");
    try {
      await apiRequest(`/api/resources/${id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const result = await apiRequest(`/api/resources/${id}/feedback`);
      setFeedback(result.feedback);
      setMyFeedback(result.myFeedback);
      setAverageRating(result.averageRating);
      setFeedbackCount(result.feedbackCount);
      setRating(result.myFeedback?.rating ?? 0);
      setComment(result.myFeedback?.comment ?? "");
      setFeedbackMessage("Your feedback has been saved.");
    } catch (feedbackError) {
      setFeedbackMessage(feedbackError.message);
    } finally {
      setFeedbackBusy(false);
    }
  }

  async function deleteFeedback() {
    setFeedbackBusy(true);
    setFeedbackMessage("");
    try {
      await apiRequest(`/api/resources/${id}/feedback`, { method: "DELETE" });
      const result = await apiRequest(`/api/resources/${id}/feedback`);
      setFeedback(result.feedback);
      setMyFeedback(null);
      setAverageRating(result.averageRating);
      setFeedbackCount(result.feedbackCount);
      setRating(0);
      setComment("");
      setFeedbackMessage("Your feedback has been removed.");
    } catch (feedbackError) {
      setFeedbackMessage(feedbackError.message);
    } finally {
      setFeedbackBusy(false);
    }
  }

  if (isLoading) {
    return <main className="min-h-screen bg-[#f4f2eb] p-6 text-slate-700">Loading resource…</main>;
  }

  if (error || !resource) {
    return (
      <main className="min-h-screen bg-[#f4f2eb] p-6 text-slate-700">
        <Link className="font-semibold text-emerald-800 underline" href="/?tab=browse">← Back to Browse</Link>
        <p className="mt-6 rounded-xl bg-white p-5">{error || "Resource not found."}</p>
      </main>
    );
  }

  const fileExtension = resource.fileName.split(".").pop().toLowerCase();
  const isPdf = fileExtension === "pdf";
  const isPptx = fileExtension === "pptx";
  const isImage = ["png", "jpg", "jpeg"].includes(fileExtension);
  const isText = fileExtension === "txt";
  const hasUploadedFile = resource.fileUrl === `/api/resources/${resource.id}/download`;
  const previewUrl = `/api/resources/${resource.id}/download?preview=1`;
  const displayExtension = resource.fileName.includes(".") ? fileExtension.toUpperCase() : "FILE";

  return (
    <main className="min-h-screen bg-[#f4f2eb] text-slate-900">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="text-lg font-extrabold leading-tight text-emerald-800">Campus Companion</Link>
          <Link href="/?tab=browse" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">← Browse resources</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Resource details</p>
        <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.9fr)]">
          <section className="overflow-hidden rounded-2xl">
            <div className={isPdf || isPptx ? "flex items-center justify-center" : "flex min-h-[55vh] items-center justify-center overflow-hidden rounded-xl bg-slate-100 lg:min-h-[72vh]"}>
              {!hasUploadedFile ? (
                <p className="max-w-md p-8 text-center text-sm text-slate-600">This resource record has no uploaded file to preview.</p>
              ) : isPdf ? (
                <PdfViewer src={previewUrl} />
              ) : isPptx ? (
                <PptxViewer src={previewUrl} />
              ) : isImage ? (
                <Image src={previewUrl} alt={resource.title} width={1600} height={1200} unoptimized className="max-h-[75vh] w-full object-contain" />
              ) : isText ? (
                <iframe title={`Preview of ${resource.title}`} src={previewUrl} className="h-[65vh] w-full bg-white lg:h-[75vh]" />
              ) : (
                <div className="p-10 text-center">
                  <div className="mx-auto flex h-28 w-24 items-center justify-center rounded-xl bg-emerald-50 text-2xl font-bold text-emerald-800">{displayExtension}</div>
                  <p className="mt-4 font-semibold">Preview is not available for this file type.</p>
                  <p className="mt-1 text-sm text-slate-600">You can download the file from the resource details panel.</p>
                </div>
              )}
            </div>
          </section>

          <aside className="rounded-2xl bg-white p-5 shadow-sm sm:p-6">
            <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">{resource.type.replaceAll("_", " ")}</span>
            <h1 className="mt-4 text-2xl font-bold leading-tight">{resource.title}</h1>
            <p className="mt-3 text-sm text-slate-600">{resource.course ? `${resource.course.code} · ${resource.course.name}` : "General resource"}</p>
            {resource.description ? <div className="mt-5 border-t border-slate-100 pt-4"><h2 className="text-sm font-semibold">Description</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">{resource.description}</p></div> : null}
            <div className="mt-5 border-t border-slate-100 pt-4">
              <p className="text-sm font-semibold">{resource.uploader.name}</p>
              <p className="mt-1 text-xs text-slate-500">Uploaded {new Date(resource.createdAt).toLocaleDateString()}</p>
              <p className="mt-3 break-all text-xs text-slate-500">{resource.fileName}{resource.fileSize ? ` · ${(resource.fileSize / (1024 * 1024)).toFixed(1)} MB` : ""}</p>
            </div>
            {hasUploadedFile ? (
              <>
                <a className="mt-6 block rounded-lg bg-emerald-800 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-900" href={`/api/resources/${resource.id}/download`}>Download resource</a>
                <button className="mt-3 block w-full rounded-lg border border-slate-300 px-4 py-3 text-center text-sm font-semibold text-slate-800 hover:border-emerald-800 hover:bg-emerald-50 disabled:opacity-50" type="button" onClick={toggleBookmark} disabled={bookmarkBusy} aria-pressed={isBookmarked}>
                  {bookmarkBusy ? "Saving…" : isBookmarked ? "✓ Saved for later" : "Save for later"}
                </button>
                {bookmarkMessage ? <p className="mt-2 text-center text-sm text-slate-600" role="status">{bookmarkMessage}</p> : null}
              </>
            ) : <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The uploaded file is not available for this demo item.</p>}
          </aside>
        </div>

        <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm sm:p-6" aria-labelledby="feedback-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="feedback-heading" className="text-xl font-bold">Student feedback</h2>
            <p className="text-sm text-slate-600">
              {averageRating === null ? "No ratings yet" : `${averageRating.toFixed(1)} out of 5 stars`} · {feedbackCount} {feedbackCount === 1 ? "rating" : "ratings"}
            </p>
          </div>

          {resource.uploader.id !== currentUserId ? (
            <form className="mt-5 border-b border-slate-100 pb-6" onSubmit={submitFeedback}>
              <span className="block text-sm font-semibold" id="resource-rating-label">Your rating</span>
              <div className="mt-1 flex items-center gap-1" role="group" aria-labelledby="resource-rating-label" aria-describedby="resource-rating-value">
                {[1, 2, 3, 4, 5].map((value) => {
                  const displayedRating = hoveredRating || rating;
                  const isFilled = value <= displayedRating;
                  return (
                    <button
                      key={value}
                      className={`rounded text-3xl leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${isFilled ? "text-amber-500" : "text-slate-300 hover:text-amber-400"}`}
                      type="button"
                      aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                      aria-pressed={rating === value}
                      onMouseEnter={() => setHoveredRating(value)}
                      onMouseLeave={() => setHoveredRating(0)}
                      onFocus={() => setHoveredRating(value)}
                      onBlur={() => setHoveredRating(0)}
                      onClick={() => setRating(value)}
                    >
                      {isFilled ? "★" : "☆"}
                    </button>
                  );
                })}
                <span className="ml-2 text-sm text-slate-600" id="resource-rating-value">{rating ? `${rating} out of 5` : "Choose a rating"}</span>
              </div>
              <label className="mt-4 block text-sm font-semibold" htmlFor="resource-comment">Comment <span className="font-normal text-slate-500">(optional)</span></label>
              <textarea id="resource-comment" className="mt-2 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={2000} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Share helpful feedback about this material" />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50" type="submit" disabled={feedbackBusy || !rating}>{feedbackBusy ? "Saving…" : myFeedback ? "Update feedback" : "Submit feedback"}</button>
                {myFeedback ? <button className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50" type="button" onClick={deleteFeedback} disabled={feedbackBusy}>Remove my feedback</button> : null}
                {feedbackMessage ? <p className="text-sm text-slate-600" role="status">{feedbackMessage}</p> : null}
              </div>
            </form>
          ) : <p className="mt-4 text-sm text-slate-600">You cannot leave feedback on your own upload.</p>}

          <div className="mt-5 space-y-4">
            {feedback.length === 0 ? <p className="text-sm text-slate-600">Be the first to review this resource.</p> : feedback.map((item) => (
              <article key={item.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-semibold">{item.user.name}</p>
                  <p className="text-sm text-amber-700">{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)} <span className="text-slate-600">{item.rating}/5</span></p>
                  <time className="text-xs text-slate-500" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString()}</time>
                </div>
                {item.comment ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{item.comment}</p> : null}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
