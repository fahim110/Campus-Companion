"use client";

import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export default function PdfViewer(props) {
  return <PdfDocumentViewer key={props.src} {...props} />;
}

function PdfDocumentViewer({ src, thumbnail = false }) {
  const canvasRef = useRef(null);
  const viewportRef = useRef(null);
  const documentRef = useRef(null);
  const renderTaskRef = useRef(null);
  const [document, setDocument] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [error, setError] = useState("");

  useEffect(() => {
    let isCurrent = true;
    const loadingTask = pdfjs.getDocument({ url: src, withCredentials: true });
    loadingTask.promise
      .then((loadedDocument) => {
        if (isCurrent) {
          documentRef.current = loadedDocument;
          setDocument(loadedDocument);
        }
      })
      .catch(() => {
        if (isCurrent) setError("This PDF could not be previewed.");
      });

    return () => {
      isCurrent = false;
      documentRef.current = null;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      loadingTask.destroy().catch(() => {});
    };
  }, [src]);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return undefined;

    const observer = new ResizeObserver(([entry]) => {
      setViewportSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !canvasRef.current || !viewportSize.width) return undefined;

    let isCurrent = true;
    async function renderPage() {
      try {
        const page = await document.getPage(pageNumber);
        if (!isCurrent || documentRef.current !== document || !canvasRef.current) return;

        const originalViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(viewportSize.width - (thumbnail ? 8 : 32), 1);
        const fitWidth = availableWidth / originalViewport.width;
        // Scale to the card width so PDF thumbnails stay readable at card size.
        const scale = fitWidth;
        const viewport = page.getViewport({ scale });
        const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d");

        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderTask = page.render({
          canvasContext: context,
          viewport,
          transform: pixelRatio === 1 ? null : [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (renderError) {
        if (isCurrent && documentRef.current === document && renderError.name !== "RenderingCancelledException") {
          setError("This PDF page could not be rendered.");
        }
      }
    }

    renderPage();

    return () => {
      isCurrent = false;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
    };
  }, [document, pageNumber, thumbnail, viewportSize]);

  const frameClass = thumbnail
    ? "relative flex h-full w-full items-center justify-center overflow-hidden bg-white"
    : "relative flex max-h-[75vh] w-full items-start justify-center overflow-auto bg-slate-100 p-3 sm:p-5";

  return (
    <div className={thumbnail ? "h-full w-full" : "w-full overflow-hidden rounded-xl border-2 border-slate-300 bg-white"}>
      {!thumbnail ? (
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2 sm:px-4">
          <span className="text-sm font-medium text-slate-600">{document ? `Page ${pageNumber} of ${document.numPages}` : "PDF preview"}</span>
          <div className="flex gap-2">
            <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" type="button" onClick={() => setPageNumber((page) => Math.max(1, page - 1))} disabled={!document || pageNumber <= 1}>Previous</button>
            <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" type="button" onClick={() => setPageNumber((page) => Math.min(document?.numPages || 1, page + 1))} disabled={!document || pageNumber >= (document?.numPages || 1)}>Next</button>
          </div>
        </div>
      ) : null}
      <div className={frameClass} ref={viewportRef}>
        {error ? <p className="p-5 text-center text-sm text-slate-600">{error}</p> : !document ? <p className="p-5 text-center text-xs text-slate-500">Loading preview…</p> : <canvas ref={canvasRef} aria-label={`PDF page ${pageNumber}`} />}
      </div>
    </div>
  );
}
