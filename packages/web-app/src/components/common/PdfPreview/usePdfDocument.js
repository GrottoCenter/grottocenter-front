import { useCallback, useEffect, useState } from 'react';
// `?url` keeps the worker out of the bundle graph: Vite emits it as a
// hashed asset and this import is just the string. It is only ever fetched when
// a Worker is constructed, i.e. when the fallback viewer actually runs.
import PDF_WORKER_URL from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

const PDFJS_ASSET_BASE_URL = `${import.meta.env.BASE_URL}assets/pdfjs`;

export const usePdfDocument = (src, savedPage) => {
  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    let loadingTask = null;
    setPdf(null);
    setPageNumber(1);
    setHasError(false);

    const load = async () => {
      try {
        // The legacy build supplies missing JavaScript features on mobile
        // browsers and WebViews; keep its worker on the same build.
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        // Idempotent, and cheap enough not to be worth guarding: the worker is
        // spawned by getDocument, not by this assignment.
        pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
        if (isCancelled) return;
        // PDF.js 6 decodes formats such as JBIG2 and JPEG 2000 through assets
        // loaded by fixed filename from this directory. Without it, rendering
        // succeeds with the undecodable images silently missing.
        loadingTask = pdfjs.getDocument({
          url: src,
          wasmUrl: `${PDFJS_ASSET_BASE_URL}/${pdfjs.version}/wasm/`
        });
        const doc = await loadingTask.promise;
        if (isCancelled) return;
        // PDF.js does not apply native viewer URL fragments itself.
        const requestedPage =
          savedPage ??
          Number(new URLSearchParams(src.split('#')[1]).get('page'));
        const initialPage = Number.isSafeInteger(requestedPage)
          ? Math.min(doc.numPages, Math.max(1, requestedPage))
          : 1;
        setPageNumber(initialPage);
        setPdf(doc);
      } catch (_error) {
        // Every failure mode lands here — network, CORS, password-protected or
        // corrupt file — and they all mean the same thing to the reader: no
        // preview. The "Open PDF" link stays as the way out.
        if (!isCancelled) setHasError(true);
      }
    };
    load();

    return () => {
      isCancelled = true;
      // Tears down the document AND its worker; destroying the task is the
      // documented way to release both.
      loadingTask?.destroy();
    };
  }, [src, savedPage]);

  const goToPage = useCallback(
    offset =>
      setPageNumber(current =>
        Math.max(1, Math.min(pdf.numPages, current + offset))
      ),
    [pdf]
  );

  return { pdf, pageNumber, pageCount: pdf?.numPages ?? 0, goToPage, hasError };
};
