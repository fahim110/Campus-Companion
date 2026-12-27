"use client";

import { useEffect, useRef, useState } from "react";

export default function PptxViewer({ src, thumbnail = false }) {
  if (thumbnail) return <PresentationThumbnail key={src} src={src} />;
  return <PresentationViewer key={src} src={src} />;
}

function PresentationThumbnail({ src }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const controller = new AbortController();
    let active = true;
    let started = false;

    async function renderThumbnail() {
      if (started) return;
      started = true;
      let presentation;
      try {
        const response = await fetch(src, { credentials: "same-origin", signal: controller.signal });
        if (!response.ok) throw new Error("Could not load presentation.");
        const data = await response.arrayBuffer();
        const { PptxRenderer } = await import("pptx-browser");
        if (!active) return;
        presentation = new PptxRenderer();
        await presentation.load(data);
        if (!active || !presentation.slideCount) throw new Error("No slide available.");
        const buffer = document.createElement("canvas");
        await presentation.renderSlide(0, buffer, 480);
        if (!active || !canvasRef.current) return;
        const canvas = canvasRef.current;
        canvas.width = buffer.width;
        canvas.height = buffer.height;
        canvas.getContext("2d").drawImage(buffer, 0, 0);
        setStatus("ready");
      } catch {
        if (active) setStatus("error");
      } finally {
        presentation?.destroy();
      }
    }

    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { observer.disconnect(); renderThumbnail(); }
    }, { rootMargin: "150px" });
    if (observer) observer.observe(container);
    else renderThumbnail();

    return () => {
      active = false;
      controller.abort();
      observer?.disconnect();
    };
  }, [src]);

  return (
    <div ref={containerRef} className="flex h-full w-full items-center justify-center bg-white" aria-hidden="true">
      {status !== "ready" ? <span className="text-xs font-semibold text-slate-500">{status === "error" ? "PPTX" : "Loading…"}</span> : null}
      <canvas ref={canvasRef} className={status === "ready" ? "h-full w-full object-cover" : "hidden"} />
    </div>
  );
}

function PresentationViewer({ src }) {
  const canvasRef = useRef(null);
  const [renderer, setRenderer] = useState(null);
  const [slide, setSlide] = useState(0);
  const [renderedSlide, setRenderedSlide] = useState(-1);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let presentation;
    const controller = new AbortController();

    async function loadPresentation() {
      try {
        const response = await fetch(src, { credentials: "same-origin", signal: controller.signal });
        if (!response.ok) throw new Error("Could not load presentation.");
        const data = await response.arrayBuffer();
        const { PptxRenderer } = await import("pptx-browser");
        if (!active) return;
        presentation = new PptxRenderer();
        await presentation.load(data);
        if (!active) { presentation.destroy(); return; }
        if (!presentation.slideCount) throw new Error("No slides found.");
        setRenderer(presentation);
      } catch {
        if (active) setError("This PowerPoint presentation could not be previewed. You can still download it.");
      }
    }

    loadPresentation();
    return () => {
      active = false;
      controller.abort();
      presentation?.destroy();
    };
  }, [src]);

  useEffect(() => {
    if (!renderer) return undefined;
    let active = true;

    async function renderSlide() {
      try {
        // Render separately so an interrupted slide cannot overwrite the current one.
        const buffer = document.createElement("canvas");
        await renderer.renderSlide(slide, buffer, 1280);
        if (!active || !canvasRef.current) return;
        const canvas = canvasRef.current;
        canvas.width = buffer.width;
        canvas.height = buffer.height;
        canvas.getContext("2d").drawImage(buffer, 0, 0);
        setRenderedSlide(slide);
      } catch {
        if (active) setError("This slide could not be previewed. You can still download the presentation.");
      }
    }

    renderSlide();
    return () => { active = false; };
  }, [renderer, slide]);

  const rendering = renderedSlide !== slide;
  function goToSlide(nextSlide) {
    setError("");
    setSlide(nextSlide);
  }
  return (
    <div className="w-full overflow-hidden rounded-xl border-2 border-slate-300 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2 sm:px-4">
        <span className="text-sm font-medium text-slate-600" aria-live="polite">{renderer ? `Slide ${slide + 1} of ${renderer.slideCount}` : "PowerPoint preview"}</span>
        <div className="flex gap-2">
          <button type="button" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" disabled={!renderer || (rendering && !error) || slide === 0} onClick={() => goToSlide(slide - 1)}>Previous</button>
          <button type="button" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" disabled={!renderer || (rendering && !error) || slide >= renderer.slideCount - 1} onClick={() => goToSlide(slide + 1)}>Next</button>
        </div>
      </div>
      <div className="flex min-h-40 items-center justify-center bg-slate-100 p-3 sm:p-5">
        {error ? <p className="p-4 text-center text-sm text-slate-600" role="alert">{error}</p> : null}
        {!error && rendering ? <p className="p-4 text-sm text-slate-600" role="status">Loading slide…</p> : null}
        <canvas ref={canvasRef} aria-label={`PowerPoint slide ${slide + 1}`} className={error || rendering ? "hidden" : "max-h-[70vh] max-w-full object-contain"} />
      </div>
    </div>
  );
}
