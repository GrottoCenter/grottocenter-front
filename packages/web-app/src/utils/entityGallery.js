import { REFERENCE_TYPES } from './documentReference';
import { DocumentTypes } from './documentTypeHelpers';
import { getDocumentMedia, isModelFile } from './mediaUtils';
import { getDocumentFiles, prepareEntityTopographies } from './topography';

const MEDIA_TYPES = new Set([
  DocumentTypes.IMAGE,
  DocumentTypes.STILL_IMAGE,
  DocumentTypes.MOVING_IMAGE
]);

// Classify whole documents before collecting media. A gallery document's
// remaining attachments stay on its detail page, never in a second section.
export const getEntityDocumentSections = (documents, locale) => {
  const drawings = [];
  const publications = [];
  const gallery = [];
  const otherDocuments = [];

  documents.forEach(document => {
    if (document.type === DocumentTypes.TOPOGRAPHIC_DRAWING) {
      drawings.push(document);
      return;
    }
    if (REFERENCE_TYPES.has(document.type)) {
      publications.push(document);
      return;
    }

    const files = getDocumentFiles(document);
    const visibleDocument = { ...document, files };
    if (
      MEDIA_TYPES.has(document.type) ||
      files.some(file => isModelFile(file.fileName))
    ) {
      const media = getDocumentMedia([visibleDocument]);
      if (media.length) {
        gallery.push(...media);
        return;
      }
    }
    otherDocuments.push(visibleDocument);
  });

  return {
    topographies: prepareEntityTopographies(drawings, locale),
    gallery,
    publications,
    otherDocuments
  };
};
