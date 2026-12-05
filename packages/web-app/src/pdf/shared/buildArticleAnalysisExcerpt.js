import PDF_WORKER_URL from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import {
  DOCUMENT_AI_LIMITS,
  DOCUMENT_AI_MAX_FILE_SIZE
} from '@/utils/documentAnalysis';

const invalidPages = () =>
  Object.assign(new Error('Invalid PDF pages for analysis'), { status: 422 });

const getPageNumbers = (ranges, pageCount) => {
  if (!ranges.length) throw invalidPages();
  const pageNumbers = new Set();
  for (const { start, end } of ranges) {
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < start ||
      end > pageCount ||
      end - start >= DOCUMENT_AI_LIMITS.pages
    )
      throw invalidPages();
    for (let page = start; page <= end; page += 1) pageNumbers.add(page);
    if (pageNumbers.size > DOCUMENT_AI_LIMITS.pages) throw invalidPages();
  }
  return [...pageNumbers].sort((a, b) => a - b);
};

export const buildArticleAnalysisExcerpt = async (file, ranges, signal) => {
  const [pdfjs, { PDFDocument }, bytes] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdf-lib'),
    file.arrayBuffer()
  ]);
  signal.throwIfAborted();
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
  const source = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    wasmUrl: `${import.meta.env.BASE_URL}assets/pdfjs/${pdfjs.version}/wasm/`
  });
  const cancel = () => {
    source.destroy().catch(() => {});
  };
  signal.addEventListener('abort', cancel, { once: true });
  const canvas = document.createElement('canvas');
  try {
    const pdf = await source.promise;
    const pageNumbers = getPageNumbers(ranges, pdf.numPages);
    const excerpt = await PDFDocument.create();
    let imageSize = 0;
    // Render only the selected pages. Copying PDF objects can import shared
    // resources or annotations that refer to other pages of the issue.
    // Render sequentially to reuse the canvas and enforce the running size limit.
    /* eslint-disable no-await-in-loop */
    for (const pageNumber of pageNumbers) {
      signal.throwIfAborted();
      const page = await pdf.getPage(pageNumber);
      const dimensions = page.getViewport({ scale: 1 });
      const { width, height } = dimensions;
      const scale = Math.min(2.5, 4096 / Math.max(width, height));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({
        canvas,
        viewport,
        background: '#fff',
        annotationMode: pdfjs.AnnotationMode.DISABLE
      }).promise;
      signal.throwIfAborted();
      const image = canvas.toDataURL('image/jpeg', 0.92);
      imageSize += image.length * 0.75;
      if (imageSize > DOCUMENT_AI_MAX_FILE_SIZE) {
        throw Object.assign(new Error('PDF exceeds the analysis size limit'), {
          status: 413
        });
      }
      const embedded = await excerpt.embedJpg(image);
      excerpt
        .addPage([width, height])
        .drawImage(embedded, { x: 0, y: 0, width, height });
      page.cleanup();
    }
    /* eslint-enable no-await-in-loop */
    const output = await excerpt.save();
    signal.throwIfAborted();
    return new File([output], 'article.pdf', { type: 'application/pdf' });
  } catch (error) {
    signal.throwIfAborted();
    if (error.status) throw error;
    throw Object.assign(error, { status: 422 });
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = 0;
    canvas.height = 0;
    await source.destroy().catch(() => {});
  }
};
