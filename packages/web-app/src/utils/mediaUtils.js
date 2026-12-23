import {
  getFileExtension,
  getThumbnailSources,
  isPreviewableImageFile,
  isRasterImageFile
} from '@/components/common/DocumentsList/utils/imageUtils';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.ogv', '.avi', '.mpeg']);
const AUDIO_EXTENSIONS = new Set([
  '.mp3',
  '.ogg',
  '.wav',
  '.m4a',
  '.flac',
  '.aac',
  '.opus'
]);

export const isAudioFile = fileName =>
  AUDIO_EXTENSIONS.has(getFileExtension(fileName));

export const isVideoFile = fileName =>
  VIDEO_EXTENSIONS.has(getFileExtension(fileName));

export const isModelFile = fileName => getFileExtension(fileName) === '.glb';

export const isGalleryFile = fileName =>
  isPreviewableImageFile(fileName) ||
  isVideoFile(fileName) ||
  isModelFile(fileName);

export const getDocumentMedia = documents =>
  (documents ?? []).flatMap(document =>
    (document.files ?? [])
      .filter(file => isGalleryFile(file.fileName))
      .map(file => ({
        ...file,
        documentId: document.id,
        documentType: document.type,
        documentTitle: document.title,
        description: file.description || document.description
      }))
  );

// Linked documents already contain validated files. This is a selection aid;
// the API remains responsible for format, document visibility and link checks.
export const getFeaturedImageCandidates = documents =>
  (documents ?? [])
    .filter(document => !document.isDeleted && !document.redirectTo)
    .flatMap(document =>
      (document.files ?? [])
        .filter(
          file => file.isValidated !== false && isRasterImageFile(file.fileName)
        )
        .map(file => ({ ...file, documentTitle: document.title }))
    );

export const getMediaPoster = file =>
  file.thumbnails?.large ||
  file.thumbnails?.medium ||
  file.thumbnails?.small ||
  undefined;

export const getMediaThumbnailSources = file =>
  getThumbnailSources(
    isVideoFile(file.fileName) || isModelFile(file.fileName)
      ? { ...file, completePath: undefined }
      : file
  );
