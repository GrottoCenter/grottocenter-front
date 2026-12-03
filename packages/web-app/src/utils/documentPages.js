export const normalizeDocumentPages = value =>
  String(value ?? '')
    .trim()
    .replace(/\s*[-‐‑‒–—−]\s*/g, '-')
    .replace(/\s*,\s*/g, ',');

export const normalizeDocumentPagesForType = (pages, rules) => {
  if (pages == null) return pages;
  if (rules.hasArticlePages) return normalizeDocumentPages(pages);
  if (rules.hasPageCount) return pages.trim();
  return pages;
};

export const getDocumentPageRanges = value => {
  const pages = normalizeDocumentPages(value);
  if (!pages) return [];

  return pages.split(',').map(segment => {
    const match = /^(\d+)(?:-(\d+))?$/.exec(segment);
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] === undefined ? null : Number(match[2]);
    if (!Number.isSafeInteger(start) || start < 1) return null;
    if (end !== null && (!Number.isSafeInteger(end) || end < start))
      return null;
    return { start, end };
  });
};

export const isDocumentPagesFormatValid = value =>
  getDocumentPageRanges(value).every(Boolean);

export const isDocumentPageCount = value =>
  /^0*[1-9]\d*$/.test(String(value ?? '').trim());

export const isDocumentPageCountValid = (value, initialValue) =>
  value === initialValue ||
  !String(value ?? '').trim() ||
  isDocumentPageCount(value);
