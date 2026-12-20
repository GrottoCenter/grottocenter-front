import {
  getFileExtension,
  isImageFile
} from '@/components/common/DocumentsList/utils/imageUtils';
import { isPdfUrl } from './pdfUrl';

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
  file.isPanorama !== true &&
  (isImageFile(file.fileName) || getFileExtension(file.fileName) === '.svg');

export const isTopographyPdf = file =>
  getFileExtension(file.fileName) === '.pdf' || isPdfUrl(file.completePath);

export const getDrawingBounds = (width, height) => [
  [-height, 0],
  [0, width]
];

// Only shorten literal filenames. The API does not separate plans and profiles.
export const getDrawingLabel = (name, title) => {
  const stem = name.replace(/\.[^.]+$/, '') || name;
  const prefix = title && `${title.trim()} - `;
  return prefix && stem.startsWith(prefix)
    ? stem.slice(prefix.length) || stem
    : stem;
};
