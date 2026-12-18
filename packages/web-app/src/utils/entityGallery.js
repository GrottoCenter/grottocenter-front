import { DocumentTypes } from './documentTypeHelpers';
import { getDocumentMedia } from './mediaUtils';
import { getDocumentFiles } from './topography';

const MEDIA_TYPES = new Set([
  DocumentTypes.IMAGE,
  DocumentTypes.STILL_IMAGE,
  DocumentTypes.MOVING_IMAGE
]);

export const isMediaDocumentType = type => MEDIA_TYPES.has(type);

// A photo attached to an article belongs to that article's viewer only.
export const getEntityGallery = documents =>
  getDocumentMedia(
    documents
      .filter(document => isMediaDocumentType(document.type))
      .map(document => ({ ...document, files: getDocumentFiles(document) }))
  );
