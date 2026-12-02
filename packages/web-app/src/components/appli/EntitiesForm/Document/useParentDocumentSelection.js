import { useCallback, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { documentQueryOptions } from '@/api/documentQueryOptions';
import { useLanguages } from '@/hooks';
import { normalizePublicationDate } from '@/utils/documentDate';
import {
  DocumentTypes,
  getParentDocumentType
} from '@/utils/documentTypeHelpers';
import { DOCUMENT_AUTHORIZE_TO_PUBLISH } from './formElements/AddFileForm/FileHelpers';
import { EMPTY_PARENT_SELECTION, getPublicationRights } from './documentDraft';

// Only an explicit parent selection inherits metadata. Merely displaying an
// existing document's parent must not overwrite its edited fields.
const useParentDocumentSelection = ({
  document,
  setDocument,
  attributeVersionsRef,
  isNewDocument,
  initialParent
}) => {
  const queryClient = useQueryClient();
  const { data: languages, refetch: fetchLanguages } = useLanguages();
  const selectionVersionRef = useRef(0);
  const { type } = document;
  const isMountedRef = useRef(false);
  const isInitializedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const selectParent = useCallback(
    async (selection, { inheritOrganizations = true } = {}) => {
      const version = ++selectionVersionRef.current;
      const attributeVersions = { ...attributeVersionsRef.current };
      // Only replace an empty title or the untouched collection-name prefill.
      // A contributor's issue suffix or custom title belongs to them.
      const shouldPrefillTitle =
        isNewDocument &&
        type === DocumentTypes.ISSUE &&
        (!document.title || document.title === document.parent?.title);
      setDocument(current => ({
        ...current,
        ...EMPTY_PARENT_SELECTION,
        ...current.inheritedPublicationRights?.previous,
        ...(!selection && shouldPrefillTitle ? { title: '' } : {}),
        parent: selection,
        isParentPending: !!selection
      }));
      if (!selection) return;

      const isUnchanged = field =>
        attributeVersions[field] === attributeVersionsRef.current[field];
      // Resolve the selection and its inherited metadata in one draft update.
      const finishSelection = (attributes, authorization) => {
        setDocument(current => {
          if (
            !isMountedRef.current ||
            version !== selectionVersionRef.current ||
            !isUnchanged('type') ||
            !isUnchanged('parent') ||
            current.type !== type ||
            current.parent?.id !== selection.id
          )
            return current;
          const inheritedAttributes = Object.fromEntries(
            Object.entries(attributes).filter(([field]) => isUnchanged(field))
          );
          const previousRights = getPublicationRights(current);
          const inheritRights =
            authorization && Object.keys(previousRights).every(isUnchanged);
          return {
            ...current,
            ...inheritedAttributes,
            ...(inheritRights && {
              authorizationDocument: authorization,
              selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH,
              inheritedPublicationRights: { previous: previousRights }
            }),
            isParentPending: false
          };
        });
      };

      try {
        const [details, languageResult] = await Promise.all([
          queryClient.fetchQuery(documentQueryOptions(selection.id)),
          languages ? { data: languages } : fetchLanguages()
        ]);
        const expectedParentType = getParentDocumentType(type);
        if (
          details.isDeleted ||
          (expectedParentType && details.type !== expectedParentType)
        ) {
          finishSelection({
            parent: null,
            parentSelectionError: { message: 'documentForm.invalidParent' }
          });
          return;
        }

        const attributes = {
          parent: { ...selection, title: details.title, type: details.type }
        };
        if (shouldPrefillTitle && details.title)
          attributes.title = details.title;
        // Contextual links may only supply an ID. Resolve the selector's label
        // through the same detail request used for inheritance.
        if (
          isNewDocument &&
          typeof details.mainLanguage === 'string' &&
          details.mainLanguage
        ) {
          attributes.mainLanguage = details.mainLanguage;
          attributes.mainLanguageName =
            languageResult.data?.find(
              language => language.id === details.mainLanguage
            )?.refName ?? details.mainLanguage;
        }
        if (isNewDocument && inheritOrganizations) {
          attributes.editor = details.editor ?? null;
          attributes.library = details.library ?? null;
        }
        if (isNewDocument && type === DocumentTypes.ARTICLE) {
          attributes.parentPublicationDate = normalizePublicationDate(
            details.datePublication
          );
        }
        // Resolve the granted license from the authorization itself.
        const authorization =
          isNewDocument &&
          details.authorizationDocument?.id &&
          details.option === DOCUMENT_AUTHORIZE_TO_PUBLISH
            ? details.authorizationDocument
            : null;
        finishSelection(attributes, authorization);
      } catch (error) {
        const unavailable = [403, 404].includes(error.status);
        const canKeepSelection = !unavailable && !!selection.title;
        finishSelection({
          parent: canKeepSelection ? selection : null,
          parentSelectionError: {
            message: unavailable
              ? 'documentForm.invalidParent'
              : 'documentForm.parentLoadFailed',
            retrySelection: unavailable ? null : selection
          }
        });
      }
    },
    [
      type,
      isNewDocument,
      document.title,
      document.parent?.title,
      setDocument,
      attributeVersionsRef,
      queryClient,
      languages,
      fetchLanguages
    ]
  );

  useEffect(() => {
    if (!initialParent || isInitializedRef.current) return;
    isInitializedRef.current = true;
    selectParent(initialParent);
  }, [initialParent, selectParent]);

  return selectParent;
};

export default useParentDocumentSelection;
