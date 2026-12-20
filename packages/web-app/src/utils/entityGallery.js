import { DocumentTypes } from './documentTypeHelpers';
import { getDocumentMedia, isGalleryFile, isModelFile } from './mediaUtils';
import { getDocumentFiles } from './topography';

const MEDIA_TYPES = new Set([
  DocumentTypes.IMAGE,
  DocumentTypes.STILL_IMAGE,
  DocumentTypes.MOVING_IMAGE
]);

export const isMediaDocumentType = type => MEDIA_TYPES.has(type);

const MODEL_TYPES = new Set([
  DocumentTypes.INTERACTIVE_RESOURCE,
  DocumentTypes.PHYSICAL_OBJECT,
  DocumentTypes.TOPOGRAPHIC_DATA,
  DocumentTypes.DATASET
]);

const isEntityGalleryFile = (type, file) =>
  isMediaDocumentType(type)
    ? isGalleryFile(file.fileName)
    : MODEL_TYPES.has(type) && isModelFile(file.fileName);

// A photo attached to an article belongs to that article's viewer only.
export const getEntityGallery = documents =>
  getDocumentMedia(
    documents.map(document => ({
      ...document,
      files: getDocumentFiles(document).filter(file =>
        isEntityGalleryFile(document.type, file)
      )
    }))
  );
