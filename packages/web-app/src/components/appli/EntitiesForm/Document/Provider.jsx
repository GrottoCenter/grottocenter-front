import { useState, createContext, useCallback, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { useDocument } from '@/hooks/queries/useDocument';
import {
  DocumentTypes,
  getDocumentTypeRules,
  hasSameDocumentId,
  isDocumentSelfParent
} from '@/utils/documentTypeHelpers';
import {
  IS_INTACT,
  IS_NEW,
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  isPublicationAuthorizationOption,
  isRetainedFile
} from './formElements/AddFileForm/FileHelpers';
import { EMPTY_PARENT_SELECTION, getPublicationRights } from './documentDraft';
import { validateDocumentForm } from './documentFormValidation';
import { defaultDocumentValuesTypes, simpleCaverType } from './types';
import useGrantedPublicationLicense from './useGrantedPublicationLicense';
import useParentDocumentSelection from './useParentDocumentSelection';
import usePhotoDatePrefill from './usePhotoDatePrefill';

export const defaultDocAttributes = {
  id: null,
  identifier: null,
  identifierType: null,
  identifierPdfPageOffset: null,
  datePublication: '',
  hasEditedPublicationDate: false,
  creatorComment: '',
  authors: [],
  authorsOrganization: [],
  editor: null,
  library: null,
  type: DocumentTypes.UNKNOWN,
  title: '',
  description: '',
  subjects: [],
  pages: null,
  issue: '',
  license: null,
  mainLanguage: '000',
  mainLanguageName: '',
  iso3166: [],
  ...EMPTY_PARENT_SELECTION,
  files: [],
  declinedParentAuthorization: null,
  authorizationDocument: null,
  selectOptionAuthorizationDocument: null
};

export const DocumentFormContext = createContext({
  document: defaultDocAttributes,
  isNewDocument: true,
  hasStoredAuthorization: false,
  isResolvingParentAuthorization: false,
  parentAuthorizationError: null,
  retryParentAuthorization: () => {},
  grantedPublicationLicense: null,
  blocksTypeChange: false,
  incompatibleFiles: [],
  allowEntityCreation: true,
  prefilledPhotoAuthor: null,
  isDirty: false,
  isFormValid: true,
  blockingField: null,
  validationAttempt: null,
  invalidField: null,
  flagValidationError: () => {},
  lengthErrors: [],
  updateAttribute: (_attributeName, _newValue) => {},
  selectParent: () => {},
  resetContext: () => {}
});

const getCollectionPublicationRights = document => {
  const { authorizationDocument, license } = getPublicationRights(document);
  const hasAuthorization = !!authorizationDocument?.id;
  return {
    license: hasAuthorization ? license : null,
    authorizationDocument,
    selectOptionAuthorizationDocument: hasAuthorization
      ? DOCUMENT_AUTHORIZE_TO_PUBLISH
      : null
  };
};

const normalizeInitialValues = values => {
  if (!values) return {};
  const { option, files, authors, authorsOrganization, ...rest } = values;
  return {
    ...rest,
    parent:
      typeof rest.parent === 'number' || typeof rest.parent === 'string'
        ? { id: rest.parent }
        : (rest.parent ?? null),
    selectOptionAuthorizationDocument:
      isPublicationAuthorizationOption(option) || rest.authorizationDocument?.id
        ? DOCUMENT_AUTHORIZE_TO_PUBLISH
        : (option ?? null),
    files: (files ?? []).map(f => ({ ...f, state: f.state ?? IS_INTACT })),
    authors: authors ?? [],
    authorsOrganization: authorsOrganization ?? []
  };
};

const createFormState = document => {
  const collectionRights = getCollectionPublicationRights(document);
  return {
    document:
      document.type === DocumentTypes.COLLECTION
        ? { ...document, ...collectionRights }
        : document,
    collectionRights,
    isDirty: false,
    preCollectionDraft: null
  };
};

// Restore the original parent and publication choices when undoing a switch
// to Collection. The collection keeps its own draft across type changes.
const changeDocumentType = (state, type, isNewDocument) => {
  const { document, collectionRights, preCollectionDraft } = state;
  const keepParent =
    getDocumentTypeRules(document.type).parentType ===
    getDocumentTypeRules(type).parentType;
  const hasPrefilledTitle =
    isNewDocument &&
    document.type === DocumentTypes.ISSUE &&
    !!document.title &&
    document.title === document.parent?.title;
  if (type === DocumentTypes.COLLECTION) {
    return {
      ...state,
      preCollectionDraft: {
        ...getPublicationRights(document),
        type: document.type,
        parent: document.isParentPending ? null : document.parent,
        parentPublicationDate: document.parentPublicationDate,
        ...(hasPrefilledTitle && { title: document.title })
      },
      document: {
        ...document,
        ...collectionRights,
        ...EMPTY_PARENT_SELECTION,
        type,
        ...(hasPrefilledTitle && { title: '' })
      }
    };
  }
  if (document.type === DocumentTypes.COLLECTION) {
    const draft = preCollectionDraft?.type === type ? preCollectionDraft : null;
    return {
      ...state,
      document: {
        ...document,
        ...getPublicationRights(),
        ...EMPTY_PARENT_SELECTION,
        ...draft,
        type,
        title: document.title || draft?.title || ''
      },
      collectionRights: getCollectionPublicationRights(document),
      preCollectionDraft: null
    };
  }
  return {
    ...state,
    document: {
      ...document,
      ...(keepParent
        ? {}
        : {
            ...EMPTY_PARENT_SELECTION,
            ...(hasPrefilledTitle && { title: '' })
          }),
      type
    }
  };
};

const Provider = ({
  children,
  initialValues,
  persistedDocument,
  creationContext,
  allowEntityCreation = true
}) => {
  const [formState, setFormState] = useState(() => {
    const creation = initialValues ? null : creationContext;
    const photo = creation?.photo;
    const prefilledPhotoAuthor = photo ? creation.photoAuthor : null;
    const state = createFormState({
      ...defaultDocAttributes,
      ...(creation && { type: creation.type }),
      ...(photo && { files: [photo] }),
      ...(prefilledPhotoAuthor && { authors: [prefilledPhotoAuthor] }),
      ...normalizeInitialValues(initialValues)
    });
    return { ...state, isDirty: !!photo, prefilledPhotoAuthor };
  });
  const { document: draft, prefilledPhotoAuthor } = formState;
  const isNewDocument = !initialValues;
  const rules = getDocumentTypeRules(draft.type);
  // The multipart API cannot clear a stored publication option.
  const hasStoredAuthorization = !!(persistedDocument ?? initialValues)
    ?.authorizationDocument?.id;
  const ownAuthorizationId =
    rules.hasFileSharing || rules.hasCollectionSharing
      ? draft.authorizationDocument?.id
      : undefined;
  const { declinedParentAuthorization } = draft;
  const hasDeclinedParentAuthorization =
    hasSameDocumentId(
      declinedParentAuthorization?.parentId,
      draft.parent?.id
    ) &&
    (declinedParentAuthorization.hasFiles || !draft.files.some(isRetainedFile));
  const canInheritAuthorization =
    (draft.type === DocumentTypes.ISSUE ||
      (isNewDocument && draft.type === DocumentTypes.ARTICLE)) &&
    draft.parent?.id &&
    !isDocumentSelfParent(draft) &&
    !draft.isParentPending &&
    !draft.parentSelectionError &&
    !hasStoredAuthorization &&
    !ownAuthorizationId &&
    !draft.selectOptionAuthorizationDocument &&
    !hasDeclinedParentAuthorization &&
    (isNewDocument || draft.files.some(file => file.state === IS_NEW));
  const parentQuery = useDocument(
    canInheritAuthorization ? draft.parent.id : null
  );
  const parentDetails = parentQuery.data;
  const hasParentLoadError =
    canInheritAuthorization && (parentQuery.isError || parentQuery.isPaused);
  const parentAuthorization =
    canInheritAuthorization &&
    !hasParentLoadError &&
    parentDetails &&
    parentDetails.type === rules.parentType &&
    !parentDetails.isDeleted &&
    (draft.type === DocumentTypes.ISSUE ||
      isPublicationAuthorizationOption(parentDetails.option))
      ? parentDetails.authorizationDocument
      : null;
  const grantedPublicationLicense = useGrantedPublicationLicense(
    ownAuthorizationId ?? parentAuthorization?.id
  );
  const hasInheritedAuthorization =
    !!parentAuthorization?.id && !!grantedPublicationLicense.license;
  const isResolvingParentAuthorization =
    parentQuery.isLoading ||
    (hasParentLoadError && parentQuery.isFetching) ||
    (!!parentAuthorization?.id && grantedPublicationLicense.isLoading);
  let parentAuthorizationError = null;
  if (hasParentLoadError)
    parentAuthorizationError = 'documentForm.parentAuthorizationLoadFailed';
  else if (parentAuthorization?.id && grantedPublicationLicense.isError)
    parentAuthorizationError = 'documentForm.unavailableGrantedLicense';
  const retryParentAuthorization = hasParentLoadError
    ? parentQuery.refetch
    : grantedPublicationLicense.retry;
  const document = useMemo(() => {
    const inheritsIssueDate =
      isNewDocument &&
      draft.type === DocumentTypes.ARTICLE &&
      draft.parent &&
      !draft.datePublication &&
      !draft.hasEditedPublicationDate &&
      draft.parentPublicationDate;
    const withDate = inheritsIssueDate
      ? { ...draft, datePublication: draft.parentPublicationDate }
      : draft;
    return ownAuthorizationId || hasInheritedAuthorization
      ? {
          ...withDate,
          ...(hasInheritedAuthorization && {
            authorizationDocument: parentAuthorization,
            hasInheritedAuthorization,
            parent: {
              ...withDate.parent,
              title:
                parentDetails.title ||
                withDate.parent.title ||
                String(withDate.parent.id)
            }
          }),
          license: grantedPublicationLicense.license ?? null,
          selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH
        }
      : withDate;
  }, [
    draft,
    grantedPublicationLicense.license,
    hasInheritedAuthorization,
    isNewDocument,
    ownAuthorizationId,
    parentDetails,
    parentAuthorization
  ]);
  const setDocument = useCallback(update => {
    setFormState(state => {
      const nextDocument = update(state.document);
      return nextDocument === state.document
        ? state
        : { ...state, document: nextDocument };
    });
  }, []);
  const initialType = (persistedDocument ?? initialValues)?.type ?? null;
  const storedLicense =
    document.type === initialType ||
    getDocumentTypeRules(document.type).hasFileSharing
      ? (initialValues?.license ?? persistedDocument?.license)
      : null;
  const initialReportPages =
    initialValues?.type === DocumentTypes.REPORT
      ? initialValues.pages
      : undefined;
  const attributeVersionsRef = useRef({});
  usePhotoDatePrefill({
    document: draft,
    setDocument,
    attributeVersionsRef
  });
  const loadParent = useParentDocumentSelection({
    document: draft,
    setDocument,
    attributeVersionsRef,
    isNewDocument,
    initialParent: isNewDocument ? creationContext?.parent : null
  });
  const selectParent = useCallback(
    (parent, { isAutomatic = false, ...options } = {}) => {
      if (!isAutomatic) setFormState(state => ({ ...state, isDirty: true }));
      return loadParent(parent, options);
    },
    [loadParent]
  );

  const validation = useMemo(
    () =>
      validateDocumentForm(document, {
        isNewDocument,
        hasStoredAuthorization,
        initialType,
        initialReportPages
      }),
    [
      document,
      isNewDocument,
      hasStoredAuthorization,
      initialType,
      initialReportPages
    ]
  );
  const { blockingField } = validation;
  const [validationAttempt, setValidationAttempt] = useState(null);
  const invalidField =
    validationAttempt?.field === blockingField ? blockingField : null;
  const flagValidationError = useCallback(() => {
    if (blockingField) setValidationAttempt({ field: blockingField });
  }, [blockingField]);

  const updateAttribute = useCallback(
    (attributeName, newValue, { isAutomatic = false } = {}) => {
      attributeVersionsRef.current[attributeName] =
        (attributeVersionsRef.current[attributeName] ?? 0) + 1;
      setFormState(state => {
        const current = state.document;
        if (attributeName === 'type') {
          if (newValue === current.type) return state;
          const next = changeDocumentType(state, newValue, isNewDocument);
          const clearsRights =
            getDocumentTypeRules(newValue).hasGrantedLicense ||
            (getDocumentTypeRules(current.type).hasGrantedLicense &&
              !getDocumentTypeRules(newValue).hasCollectionSharing);
          return {
            ...next,
            isDirty: true,
            document: {
              ...next.document,
              ...(current.photoDateSource && {
                datePublication: '',
                photoDateSource: null
              }),
              ...(clearsRights && getPublicationRights())
            }
          };
        }

        const updatesCollectionAuthorization =
          attributeName === 'authorizationDocument' &&
          current.type === DocumentTypes.COLLECTION;
        const nextDocument = { ...current, [attributeName]: newValue };
        if (attributeName === 'datePublication') {
          nextDocument.hasEditedPublicationDate = true;
          nextDocument.photoDateSource = null;
        }
        if (
          attributeName === 'files' &&
          current.photoDateSource &&
          !newValue.some(
            file =>
              file.file === current.photoDateSource && file.state === IS_NEW
          )
        ) {
          nextDocument.datePublication = '';
          nextDocument.photoDateSource = null;
        }
        return {
          ...state,
          isDirty:
            state.isDirty ||
            (!isAutomatic && newValue !== current[attributeName]),
          document: updatesCollectionAuthorization
            ? {
                ...nextDocument,
                ...getCollectionPublicationRights(nextDocument)
              }
            : nextDocument
        };
      });
    },
    [isNewDocument]
  );

  const resetContext = useCallback((overrides = {}) => {
    setValidationAttempt(null);
    attributeVersionsRef.current.datePublication =
      (attributeVersionsRef.current.datePublication ?? 0) + 1;
    attributeVersionsRef.current.parent =
      (attributeVersionsRef.current.parent ?? 0) + 1;
    setFormState(createFormState({ ...defaultDocAttributes, ...overrides }));
  }, []);

  const contextValue = useMemo(
    () => ({
      document,
      isNewDocument,
      hasStoredAuthorization,
      isResolvingParentAuthorization,
      parentAuthorizationError,
      retryParentAuthorization,
      grantedPublicationLicense,
      storedLicense,
      initialReportPages,
      allowEntityCreation,
      prefilledPhotoAuthor,
      isDirty: formState.isDirty,
      isFormValid: !validation.blockingField,
      ...validation,
      validationAttempt,
      invalidField,
      flagValidationError,
      updateAttribute,
      selectParent,
      resetContext
    }),
    [
      document,
      isNewDocument,
      hasStoredAuthorization,
      isResolvingParentAuthorization,
      parentAuthorizationError,
      retryParentAuthorization,
      grantedPublicationLicense,
      storedLicense,
      initialReportPages,
      allowEntityCreation,
      prefilledPhotoAuthor,
      formState.isDirty,
      validation,
      validationAttempt,
      invalidField,
      flagValidationError,
      updateAttribute,
      selectParent,
      resetContext
    ]
  );

  return (
    <DocumentFormContext.Provider value={contextValue}>
      {children}
    </DocumentFormContext.Provider>
  );
};

Provider.propTypes = {
  children: PropTypes.node.isRequired,
  initialValues: defaultDocumentValuesTypes,
  persistedDocument: defaultDocumentValuesTypes,
  creationContext: PropTypes.shape({
    type: PropTypes.oneOf([
      DocumentTypes.ARTICLE,
      DocumentTypes.ISSUE,
      DocumentTypes.IMAGE
    ]).isRequired,
    parent: PropTypes.shape({ id: PropTypes.number.isRequired }),
    photo: PropTypes.shape({
      file: PropTypes.instanceOf(File).isRequired,
      fileName: PropTypes.string.isRequired,
      state: PropTypes.oneOf([IS_NEW]).isRequired
    }),
    photoAuthor: simpleCaverType
  }),
  allowEntityCreation: PropTypes.bool
};

export default Provider;
