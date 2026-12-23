import { useMutation, useQueryClient } from '@tanstack/react-query';

import { getDocumentPanoramaError } from '@/utils/documentPanorama';
import { normalizeDocumentPagesForType } from '@/utils/documentPages';
import {
  filterDocumentPayload,
  getDocumentLicenseSource,
  getDocumentTypeRules
} from '@/utils/documentTypeHelpers';
import { documentKeys, entranceKeys, pointKeys } from '@/api/queryKeys';
import {
  postDocumentUrl,
  putDocumentUrl,
  putDocumentyWithNewEntitiesUrl
} from '../../conf/apiRoutes';
import { apiPostForm, apiPutForm, apiPut } from '../../api/client';
import { buildFormData } from '../../actions/Document/utils';
import {
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  IS_DELETED,
  IS_MODIFIED,
  IS_NEW,
  isRetainedFile
} from '../../components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';

// Map an HTTP error to the same message strings the legacy reducer produced,
// so DocumentSubmission/DocumentEdit can render them via formatMessage
// unchanged. The messages are translation keys, not user-facing text.
const buildDocErrorMessages = (verb, error) => {
  const status = error?.status;
  if (getDocumentPanoramaError(error)) return [error.body.code];
  if (status === 400) {
    const detail = error?.body?.message ?? '';
    return [`Bad request: ${detail}`];
  }
  if (status === 403) return [`You are not authorized to ${verb} a document.`];
  if (status === 404) {
    return [
      `Server-side ${verb === 'create' ? 'creation' : 'update'} of the document is not available.`
    ];
  }
  if (status === 500) {
    return [
      'A server error occurred, please try again later or contact Wikicaves for more information.'
    ];
  }
  return [];
};

const buildDocumentFormData = docAttributes => {
  const filtered = filterDocumentPayload(docAttributes);
  const rules = getDocumentTypeRules(docAttributes.type);
  const {
    files = [],
    selectOptionAuthorizationDocument: option,
    license,
    authorizationDocument,
    ...attributes
  } = filtered;
  const licenseSource = getDocumentLicenseSource(
    docAttributes,
    rules,
    files.some(isRetainedFile)
  );
  if (licenseSource === 'granted') {
    attributes.license = license;
  } else if (licenseSource === 'sharing') {
    attributes.license = license;
    attributes.option = option;
    if (option === DOCUMENT_AUTHORIZE_TO_PUBLISH)
      attributes.authorizationDocument = authorizationDocument;
  } else if (licenseSource === 'stored') {
    // The multipart API defaults an omitted license to CC BY-SA.
    attributes.license = docAttributes.storedLicense ?? license;
  }
  if (docAttributes.id && !rules.hasDate) {
    // The multipart API clears an omitted date, including on collections.
    attributes.datePublication = docAttributes.datePublication;
  }
  // Both update endpoints clear parents for types other than Article and Issue.
  if (docAttributes.id && !rules.parentType)
    attributes.library = docAttributes.library;
  if (Object.hasOwn(attributes, 'identifierPdfPageOffset')) {
    attributes.identifierPdfPageOffset ??= '';
  }
  attributes.pages = normalizeDocumentPagesForType(attributes.pages, rules);
  const formData = new FormData();
  buildFormData(formData, attributes);
  return {
    formData,
    files: rules.allowsFiles
      ? files
      : (docAttributes.files ?? []).filter(
          file => file.id && file.state === IS_DELETED
        )
  };
};

const appendNewFiles = (formData, files) => {
  if (!files.length) return;
  // Keep one metadata entry per upload so multipart parsers cannot shift an
  // offset onto another file by compacting sparse indices. Send all text fields
  // before the binaries, including existing-file changes in update requests.
  buildFormData(
    formData,
    files.map(file => ({
      fileName: file.fileName,
      pdfPageOffset: file.pdfPageOffset ?? '',
      replacesFileId: file.replacesFileId,
      positionStrategy: file.positionStrategy
    })),
    'newFilesMetadata'
  );
  files.forEach((file, index) => {
    if (typeof file.isPanorama === 'boolean') {
      formData.append(
        `newFilesMetadata[${index}][isPanorama]`,
        String(file.isPanorama)
      );
    }
  });
  // Files share one key so the parser groups them together server-side.
  files.forEach(file => formData.append('files', file.file, file.fileName));
};

// Document creation: FormData multipart POST (files upload alongside the
// metadata). Success payload carries the created document — DocumentSubmission
// links it to an entrance when the form was opened from an entrance page.
export const useCreateDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async docAttributes => {
      const { formData, files } = buildDocumentFormData(docAttributes);
      appendNewFiles(formData, files.filter(isRetainedFile));
      try {
        const body = await apiPostForm(postDocumentUrl, formData);
        return {
          document: body?.document,
          failedFiles:
            body?.status?.errorCode === 'FileNotImported'
              ? (body.status.content ?? []).map(file => file.fileName)
              : []
        };
      } catch (err) {
        err.fileError = getDocumentPanoramaError(err, files);
        err.errorMessages = buildDocErrorMessages('create', err);
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
    }
  });
};

// Document update: same FormData contract, plus tri-state file handling —
// existing files are re-declared under state-specific parent keys so the API
// can distinguish new, modified and deleted files in a single request.
export const useUpdateDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async docAttributes => {
      const { formData, files } = buildDocumentFormData(docAttributes);
      let indexDeleted = 0;
      let indexModified = 0;
      const newFiles = [];
      for (const file of files) {
        const { file: _fileObjectJS, state, ...baseFile } = file;
        switch (state) {
          case IS_NEW:
            newFiles.push(file);
            break;
          case IS_MODIFIED:
            buildFormData(
              formData,
              {
                ...baseFile,
                isPanorama: undefined,
                pdfPageOffset: baseFile.pdfPageOffset ?? ''
              },
              `modifiedFiles[${indexModified}]`
            );
            if (typeof file.isPanorama === 'boolean') {
              formData.append(
                `modifiedFiles[${indexModified}][isPanorama]`,
                String(file.isPanorama)
              );
            }
            indexModified += 1;
            break;
          case IS_DELETED:
            buildFormData(formData, baseFile, `deletedFiles[${indexDeleted}]`);
            indexDeleted += 1;
            break;
          default:
        }
      }
      appendNewFiles(formData, newFiles);
      try {
        return await apiPutForm(putDocumentUrl(docAttributes.id), formData);
      } catch (err) {
        if (
          err.status === 400 &&
          err.body?.code === 'POSITION_STRATEGY_REQUIRED'
        ) {
          const { fileId } = err.body.metadata ?? {};
          err.fileError = {
            code: err.body.code,
            file: files.find(file => file.id === fileId)
          };
          err.errorMessages = [err.body.code];
          if (fileId)
            await queryClient.invalidateQueries({
              queryKey: pointKeys.drawing(fileId)
            });
        } else {
          err.fileError = getDocumentPanoramaError(err, files);
          err.errorMessages = buildDocErrorMessages('update', err);
        }
        throw err;
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: documentKeys.detail(variables.id)
      });
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
      // File edits can change featured-image eligibility; the API returns no
      // complete list of affected entrances, so refresh detail and popup reads.
      queryClient.invalidateQueries({ queryKey: entranceKeys.all });
      queryClient.invalidateQueries({ queryKey: pointKeys.details });
    }
  });
};

// Duplicate-resolution variant: JSON body carrying the doc plus the freshly
// created child entities. Endpoint decides which records to link vs update,
// so this cannot piggy-back on the FormData path above.
export const useUpdateDocumentWithNewEntities = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ document, newAuthors, newDescriptions }) => {
      // The name selects the form rules. The numeric ID is the API value.
      const { typeName, ...payload } = document;
      if (typeof typeName !== 'string' || !typeName.trim()) {
        throw new Error(
          'Document type name is required for duplicate resolution'
        );
      }
      const rules = getDocumentTypeRules(typeName);
      try {
        return await apiPut(putDocumentyWithNewEntitiesUrl(payload.id), {
          document: {
            // Duplicate resolution offers advanced metadata for every type.
            ...filterDocumentPayload(
              { ...payload, type: typeName },
              { preserveAdvancedMetadata: true }
            ),
            type: payload.type,
            datePublication: payload.datePublication,
            library: payload.library,
            license: payload.license,
            pages: normalizeDocumentPagesForType(payload.pages, rules)
          },
          newAuthors,
          newDescriptions
        });
      } catch (err) {
        err.errorMessages = buildDocErrorMessages('update', err);
        throw err;
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: documentKeys.detail(variables.document.id)
      });
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
      queryClient.invalidateQueries({ queryKey: entranceKeys.all });
      queryClient.invalidateQueries({ queryKey: pointKeys.details });
    }
  });
};
