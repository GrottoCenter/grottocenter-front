import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { isDocumentDateValid } from '@/utils/documentDate';
import {
  isDocumentPageCountValid,
  isDocumentPagesFormatValid
} from '@/utils/documentPages';
import { isPdfPageOffsetValid } from '@/utils/pdfUrl';
import {
  filterDocumentPayload,
  getDocumentTypeRules,
  isDocumentSelfParent
} from '@/utils/documentTypeHelpers';
import {
  AUTHORIZATION_FROM_AUTHOR,
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  IS_NEW,
  LICENSE_IN_FILE,
  isRetainedFile
} from './formElements/AddFileForm/FileHelpers';

const lengthLimits = [
  ['title', 'Title', TEXT_LENGTH_LIMITS.TITLE],
  ['identifier', 'Identifier', TEXT_LENGTH_LIMITS.DOCUMENT_IDENTIFIER],
  ['pages', 'Pages', TEXT_LENGTH_LIMITS.DOCUMENT_PAGES],
  ['issue', 'Periodical issue', TEXT_LENGTH_LIMITS.DOCUMENT_ISSUE],
  ['creatorComment', 'Comment', TEXT_LENGTH_LIMITS.DOCUMENT_COMMENT]
];

const getLengthErrors = (payload, hasPageCount) =>
  lengthLimits.flatMap(([field, label, limit]) => {
    const count = payload[field]?.length ?? 0;
    if (count <= limit) return [];
    const fieldLabel =
      field === 'pages' && hasPageCount ? 'Number of pages' : label;
    return [{ field, label: fieldLabel, limit, count }];
  });

const getIncompatibleFiles = (files, { allowsFiles, accept }) => {
  if (!allowsFiles) return files;
  if (!accept) return [];
  return files.filter(file => {
    if (file.state !== IS_NEW) return false;
    const extension = (file.fileName ?? file.file?.name)?.split('.').at(-1);
    return !accept.extensions.includes(extension?.toLowerCase());
  });
};

const getBlockingField = (
  document,
  { rules, payload, files, incompatibleFiles, lengthErrors, blocksTypeChange },
  { isNewDocument, hasStoredAuthorization, initialReportPages }
) => {
  if (!rules.hasType) return 'type';
  if (!document.title?.trim()) return 'title';
  if (rules.requiresDate && !document.datePublication) return 'date';
  if (
    rules.hasDate &&
    !isDocumentDateValid(document.datePublication, rules.requiresDate)
  )
    return 'date';
  if (
    document.isParentPending ||
    (rules.parentType &&
      (!document.parent?.id ||
        (isNewDocument && !document.parent.title) ||
        (document.parent.type && document.parent.type !== rules.parentType) ||
        isDocumentSelfParent(document)))
  )
    return 'parent';
  if (
    rules.requiresAuthor &&
    !document.authors.length &&
    !document.authorsOrganization.length
  )
    return 'authors';
  if (lengthErrors.length > 0) return lengthErrors[0].field;
  const hasValidPages = rules.hasPageCount
    ? isDocumentPageCountValid(payload.pages, initialReportPages)
    : isDocumentPagesFormatValid(payload.pages);
  if (!hasValidPages) return 'pages';
  if (Boolean(payload.identifier) !== Boolean(payload.identifierType))
    return 'identifier';
  if (
    payload.identifierType?.regexp &&
    !new RegExp(payload.identifierType.regexp).test(payload.identifier)
  )
    return 'identifier';
  if (!isPdfPageOffsetValid(payload.identifierPdfPageOffset))
    return 'identifier';
  if (
    incompatibleFiles.length > 0 ||
    files.some(
      file =>
        !isPdfPageOffsetValid(file.pdfPageOffset) ||
        (file.state === IS_NEW &&
          Math.max(file.fileName?.length ?? 0, file.file?.name?.length ?? 0) >
            TEXT_LENGTH_LIMITS.FILE_NAME)
    )
  )
    return 'files';

  if (blocksTypeChange) return 'type';
  const option = document.selectOptionAuthorizationDocument;
  const hasAuthorization = !!document.authorizationDocument?.id;
  const hasLicense = !!document.license?.id;
  if (rules.hasCollectionSharing) {
    if (!(hasStoredAuthorization || document.authorizationDocument))
      return null;
    return hasAuthorization &&
      hasLicense &&
      option === DOCUMENT_AUTHORIZE_TO_PUBLISH
      ? null
      : 'authorization';
  }
  if (rules.hasGrantedLicense) return hasLicense ? null : 'license';
  if (!rules.hasFileSharing) return null;
  if (hasAuthorization || hasStoredAuthorization)
    return hasAuthorization && hasLicense ? null : 'authorization';
  if (!files.length) return null;
  if (option === DOCUMENT_AUTHORIZE_TO_PUBLISH) return 'authorization';
  if (option !== AUTHORIZATION_FROM_AUTHOR && option !== LICENSE_IN_FILE)
    return 'sharing';
  return hasLicense ? null : 'license';
};

export const validateDocumentForm = (document, options) => {
  const rules = getDocumentTypeRules(document.type);
  const payload = filterDocumentPayload(document);
  const files = document.files.filter(isRetainedFile);
  const incompatibleFiles = getIncompatibleFiles(files, rules);
  const lengthErrors = getLengthErrors(payload, rules.hasPageCount);
  const blocksTypeChange =
    options.hasStoredAuthorization &&
    document.type !== options.initialType &&
    !rules.hasCollectionSharing &&
    !rules.hasFileSharing;
  const blockingField = getBlockingField(
    document,
    {
      rules,
      payload,
      files,
      incompatibleFiles,
      lengthErrors,
      blocksTypeChange
    },
    options
  );
  return { blockingField, blocksTypeChange, incompatibleFiles, lengthErrors };
};
