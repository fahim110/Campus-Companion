"use client";

import Link from "next/link";
import Image from "next/image";
import PdfViewer from "@/components/pdf-viewer";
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
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");

  useEffect(() => {
    let isCurrent = true;

    Promise.all([
      apiRequest(`/api/resources/${id}`),
      apiRequest(`/api/resources/${id}/bookmark`),
    ])
      .then(([resourceResult, bookmarkResult]) => {
        if (isCurrent) {
          setResource(resourceResult.resource);
          setIsBookmarked(bookmarkResult.bookmarked);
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

  if (isLoading) {
    return <main className="min-h-screen bg-[#f4f2eb] p-6 text-slate-700">Loading resource…</main>;
  }

  if (error || !resource) {
    return (
      <main className="min-h-screen bg-[#f4f2eb] p-6 text-slate-700">
        <Link className="font-semibold text-emerald-800 underline" href="/">← Back to Browse</Link>
        <p className="mt-6 rounded-xl bg-white p-5">{error || "Resource not found."}</p>
      </main>
    );
  }

  const fileExtension = resource.fileName.split(".").pop().toLowerCase();
  const isPdf = fileExtension === "pdf";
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
          <Link href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">← Browse resources</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9">
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">Resource details</p>
        <div className="mt-4 grid items-start gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.9fr)]">
          <section className="overflow-hidden rounded-2xl">
            <div className={isPdf ? "flex items-center justify-center" : "flex min-h-[55vh] items-center justify-center overflow-hidden rounded-xl bg-slate-100 lg:min-h-[72vh]"}>
              {!hasUploadedFile ? (
                <p className="max-w-md p-8 text-center text-sm text-slate-600">This resource record has no uploaded file to preview.</p>
              ) : isPdf ? (
                <PdfViewer src={previewUrl} />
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
      </div>
    </main>
  );
}
