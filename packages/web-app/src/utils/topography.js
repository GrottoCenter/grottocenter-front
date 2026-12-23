import {
  getFileExtension,
  getThumbnailSources,
  isPreviewableImageFile,
  isSvgFile
} from '@/components/common/DocumentsList/utils/imageUtils';
import { DOCUMENT_SORT_ORDERS, sortDocuments } from './documentSort';
import { findDocumentPdfUrl, isPdfUrl } from './pdfUrl';

export const getDocumentFiles = document =>
  (document?.files ?? []).filter(
    file => file.completePath && file.isValidated !== false
  );

export const getDocumentWebUrl = document => {
  if (document?.identifierType?.trim().toLowerCase() !== 'url') return null;
  try {
    const url = new URL(document.identifier);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

export const isTopographyImage = file =>
  file.isPanorama !== true && isPreviewableImageFile(file.fileName);

// SVGs can be displayed directly as images. Keep full-size raster scans
// out of the preview grid until the user opens the viewer.
export const getTopographyPreview = file =>
  getThumbnailSources(
    isSvgFile(file.fileName) ? file : { thumbnails: file.thumbnails }
  );

export const isTopographyPdf = file =>
  getFileExtension(file.fileName) === '.pdf' || isPdfUrl(file.completePath);

export const isTopographySheet = file =>
  isTopographyImage(file) || isTopographyPdf(file);

// Keep the same file objects for the rows and the viewer's sheet selector.
export const withLinkedPdf = (files, url) => {
  if (!url || files.some(file => file.completePath === url)) return files;
  const fileName = new URL(url).pathname.split('/').pop();
  return [...files, { fileName, completePath: url }];
};

export const getDrawingBounds = (width, height) => [
  [-height, 0],
  [0, width]
];

// The entity tab and the featured image share the same order and visible files.
// Document details supply their own files, including those pending moderation.
export const prepareEntityTopographies = (documents, locale) =>
  sortDocuments(documents, DOCUMENT_SORT_ORDERS.PUBLICATION_DESC, locale).map(
    document => ({
      ...document,
      files: withLinkedPdf(
        getDocumentFiles(document),
        findDocumentPdfUrl(document)
      )
    })
  );
