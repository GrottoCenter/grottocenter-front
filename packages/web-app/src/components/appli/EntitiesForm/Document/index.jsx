import { useCallback, useContext, useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useBlocker, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Stack } from '@mui/material';
import Alert from '@mui/material/Alert';
import { useIntl } from 'react-intl';
import { useDispatch } from 'react-redux';

import AppLink from '@/components/common/AppLink';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import DiscardChangesDialog from '@/components/common/DiscardChangesDialog';
import { getLicenseName } from '@/components/common/LicenseTag/helpers';
import ResponsiveActionRow from '@/components/common/ResponsiveActionRow';
import {
  documentTypeHelpers,
  getDocumentLicenseSource,
  getDocumentTypeRules
} from '@/utils/documentTypeHelpers';
import {
  useEntrance,
  useLicenses,
  findLicenseByName,
  useLinkDocumentToEntrance,
  usePoint,
  useLinkDocumentsToPoint,
  usePermissions,
  useCreateDocument,
  useUpdateDocument
} from '../../../../hooks';
import { displayLoginDialog } from '../../../../actions/Login';

import DocumentFormProvider, { DocumentFormContext } from './Provider';
import { defaultDocumentValuesTypes } from './types';
import FormContent from './FormContent';
import DocumentSubmissionDialog from './DocumentSubmissionDialog';
import DocumentSubmissionSuccess from './DocumentSubmissionSuccess';
import { isRetainedFile } from './formElements/AddFileForm/FileHelpers';
import Translate from '../../../common/Translate';

export const DocumentSubmission = ({
  onCancel,
  onSuccess,
  onDraftStateChange
}) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const permissions = usePermissions();
  const { formatMessage } = useIntl();
  const { isArticle } = documentTypeHelpers;
  const [searchParams] = useSearchParams();
  const {
    document,
    isFormValid,
    blockingField,
    flagValidationError,
    grantedPublicationLicense,
    isResolvingParentAuthorization,
    parentAuthorizationError,
    isDirty,
    isNewDocument,
    resetContext,
    selectParent,
    storedLicense
  } = useContext(DocumentFormContext);

  const [isMissingFileDialogOpen, setMissingFileDialogOpen] = useState(false);
  const [skipEntranceLink, setSkipEntranceLink] = useState(false);

  const createMutation = useCreateDocument();
  const updateMutation = useUpdateDocument();
  const activeMutation = isNewDocument ? createMutation : updateMutation;
  const isDocSubmittedWithSuccess = activeMutation.isSuccess;
  const rules = getDocumentTypeRules(document.type);
  const hasFile = document.files.some(isRetainedFile);
  const preservesStoredLicense =
    getDocumentLicenseSource(document, rules, hasFile) === 'stored' &&
    !!storedLicense;
  const {
    data: licenses,
    isFetching: isFetchingLicenses,
    refetch: reloadLicenses
  } = useLicenses({ enabled: preservesStoredLicense && !storedLicense?.id });
  const resolvedStoredLicense = storedLicense?.id
    ? storedLicense
    : findLicenseByName(licenses, getLicenseName(storedLicense));
  const isWaitingForStoredLicense =
    preservesStoredLicense && !resolvedStoredLicense;
  const isWaitingForGrant =
    blockingField === 'authorization' && grantedPublicationLicense?.isLoading;
  const isSubmitting = activeMutation.isPending;
  const submissionError = activeMutation.error;
  const errorMessages = submissionError?.errorMessages?.length
    ? submissionError.errorMessages
    : submissionError && ['genericError'];

  const entranceIdParam = isNewDocument && searchParams.get('entranceId');
  const wantsEntranceLink = Boolean(entranceIdParam) && !skipEntranceLink;
  const entranceId = Number(entranceIdParam);
  const canLoadEntrance =
    wantsEntranceLink &&
    permissions.isAuth &&
    Number.isSafeInteger(entranceId) &&
    entranceId > 0;
  const entranceQuery = useEntrance(canLoadEntrance ? entranceId : null);
  const linkedEntrance =
    wantsEntranceLink && entranceQuery.data?.id ? entranceQuery.data : null;
  const isLoadingEntrance =
    canLoadEntrance && entranceQuery.isPending && !entranceQuery.isPaused;
  const isResolvingDocument =
    isWaitingForStoredLicense ||
    isWaitingForGrant ||
    isResolvingParentAuthorization ||
    !!parentAuthorizationError ||
    document.isParentPending ||
    (wantsEntranceLink && !linkedEntrance);
  const canSubmit = isFormValid && !isResolvingDocument;
  const linkEntranceMutation = useLinkDocumentToEntrance();
  const pointIdParam = isNewDocument && searchParams.get('pointId');
  const pointId = Number(pointIdParam);
  const canLoadPoint =
    Boolean(pointIdParam) &&
    permissions.isAuth &&
    Number.isSafeInteger(pointId) &&
    pointId > 0;
  const { data: linkedPoint } = usePoint(canLoadPoint ? pointId : null);
  const linkPointMutation = useLinkDocumentsToPoint();
  const createdDocument = createMutation.data?.document;
  const isLinking =
    linkEntranceMutation.isPending || linkPointMutation.isPending;
  const hasUnsavedChanges =
    permissions.isAuth &&
    ((!isDocSubmittedWithSuccess && (isDirty || isSubmitting)) || isLinking);

  useEffect(() => {
    onDraftStateChange?.({ hasUnsavedChanges, isSubmitting });
  }, [hasUnsavedChanges, isSubmitting, onDraftStateChange]);

  useEffect(() => {
    if (!hasUnsavedChanges) return undefined;
    const handleBeforeUnload = event => {
      event.preventDefault();
      Object.assign(event, { returnValue: '' });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const linkCreatedDocument = savedDocument => {
    if (linkedEntrance) {
      linkEntranceMutation.mutate({
        entranceId: linkedEntrance.id,
        document: savedDocument
      });
    }
    if (canLoadPoint) {
      linkPointMutation.mutate({
        pointId,
        documents: [savedDocument]
      });
    }
  };

  const submitDocument = () => {
    if (!canSubmit || isSubmitting) return;
    if (isNewDocument) {
      createMutation.mutate(document, {
        onSuccess: ({ document: savedDocument }) => {
          if ((linkedEntrance || canLoadPoint) && savedDocument?.id)
            linkCreatedDocument(savedDocument);
        }
      });
    } else {
      updateMutation.mutate({
        ...document,
        storedLicense: resolvedStoredLicense
      });
    }
  };

  const onFormSubmit = event => {
    event.preventDefault();
    if (isSubmitting || isResolvingDocument) return;
    if (!isFormValid) {
      flagValidationError();
      return;
    }

    // A file is expected for this type but none is attached: ask for
    // confirmation so the user does not forget (they cannot add a file after
    // submission until a moderator validates the document). Files flagged as
    // deleted still remain in the array, so they must be excluded from the count.
    if (rules.expectFile && !hasFile) {
      setMissingFileDialogOpen(true);
      return;
    }
    submitDocument();
  };

  const onConfirmMissingFile = () => {
    setMissingFileDialogOpen(false);
    submitDocument();
  };

  const resetSubmissionState = () => {
    createMutation.reset();
    linkEntranceMutation.reset();
    linkPointMutation.reset();
    setSkipEntranceLink(false);
  };

  const onSubmitAnotherDocument = () => {
    resetSubmissionState();
    resetContext();
  };

  const onSubmitAnotherArticle = () => {
    resetSubmissionState();
    resetContext({
      type: document.type,
      editor: document.editor,
      library: document.library,
      parent: document.parent
    });
    if (document.parent) {
      selectParent(document.parent, {
        isAutomatic: true,
        inheritOrganizations: false
      });
    }
  };

  useEffect(() => {
    if (!isNewDocument && isDocSubmittedWithSuccess) onSuccess?.();
  }, [isDocSubmittedWithSuccess, isNewDocument, onSuccess]);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        hasUnsavedChanges && currentLocation.key !== nextLocation.key,
      [hasUnsavedChanges]
    )
  );

  return (
    <div>
      {blocker.state === 'blocked' && (
        <DiscardChangesDialog
          open
          onKeepEditing={blocker.reset}
          onDiscard={blocker.proceed}
        />
      )}
      {isDocSubmittedWithSuccess && (
        <DocumentSubmissionSuccess
          isArticle={isArticle(document.type)}
          isNewDocument={isNewDocument}
          failedFiles={createMutation.data?.failedFiles}
          isLinking={isLinking}
          entranceLinkFailed={Boolean(
            linkedEntrance &&
            (!createdDocument?.id || linkEntranceMutation.isError)
          )}
          createdDocumentId={createdDocument?.id}
          onRetryEntranceLink={
            linkedEntrance && createdDocument?.id
              ? () => linkCreatedDocument(createdDocument)
              : undefined
          }
          onSubmitAnotherArticle={onSubmitAnotherArticle}
          onSubmitAnotherDocument={onSubmitAnotherDocument}
          onFinish={() => navigate(-1)}
        />
      )}
      {!permissions.isAuth && (
        <Stack spacing={2}>
          <Alert severity="error" variant="outlined">
            {formatMessage({
              id: 'You must be authenticated and an user to submit a document to Grottocenter.'
            })}
          </Alert>

          <ResponsiveActionRow>
            <Button component={AppLink} to="/" variant="outlined">
              <Translate>Go to home page</Translate>
            </Button>
            <Button
              onClick={() => dispatch(displayLoginDialog())}
              variant="contained">
              <Translate>Log in</Translate>
            </Button>
          </ResponsiveActionRow>
        </Stack>
      )}
      {permissions.isAuth && !isDocSubmittedWithSuccess && (
        <>
          <DocumentSubmissionDialog
            isLoading={isSubmitting}
            isNewDocument={isNewDocument}
          />
          <form noValidate onSubmit={onFormSubmit} aria-busy={isSubmitting}>
            <FormContent
              onCancel={onCancel}
              linkedEntrance={linkedEntrance}
              linkedPointName={
                canLoadPoint ? (linkedPoint?.label ?? String(pointId)) : null
              }
              entranceNotice={
                wantsEntranceLink &&
                !linkedEntrance && (
                  <Alert
                    severity={isLoadingEntrance ? 'info' : 'error'}
                    sx={{ mb: 2 }}>
                    {formatMessage({
                      id: isLoadingEntrance
                        ? 'Loading the entrance data...'
                        : 'documentForm.entranceUnavailable'
                    })}
                    {!isLoadingEntrance && (
                      <ResponsiveActionRow>
                        {canLoadEntrance && (
                          <Button
                            type="button"
                            onClick={() => entranceQuery.refetch()}>
                            {formatMessage({ id: 'Retry' })}
                          </Button>
                        )}
                        <Button
                          type="button"
                          onClick={() => setSkipEntranceLink(true)}>
                          {formatMessage({
                            id: 'documentForm.continueWithoutEntrance'
                          })}
                        </Button>
                      </ResponsiveActionRow>
                    )}
                  </Alert>
                )
              }
              isSubmitting={isSubmitting}
              isSubmissionBlocked={isResolvingDocument}
              submissionNotice={
                (isWaitingForStoredLicense || errorMessages) && (
                  <Stack spacing={1} sx={{ mt: 2 }}>
                    {isWaitingForStoredLicense && (
                      <Alert
                        severity={isFetchingLicenses ? 'info' : 'error'}
                        action={
                          !isFetchingLicenses && (
                            <Button
                              type="button"
                              onClick={() => reloadLicenses()}>
                              {formatMessage({ id: 'Retry' })}
                            </Button>
                          )
                        }>
                        {formatMessage({
                          id: isFetchingLicenses
                            ? 'Loading ...'
                            : 'Error, the document data you are looking for is not available.'
                        })}
                      </Alert>
                    )}
                    {errorMessages?.map(error => (
                      <Alert severity="error" key={error}>
                        {formatMessage({ id: error })}
                      </Alert>
                    ))}
                  </Stack>
                )
              }
              fileError={activeMutation.error?.fileError}
            />
          </form>

          <ConfirmationDialog
            open={isMissingFileDialogOpen}
            onClose={() => setMissingFileDialogOpen(false)}
            title={formatMessage({ id: 'Submit without a file?' })}
            onConfirm={onConfirmMissingFile}
            confirmLabel={formatMessage({ id: 'Submit anyway' })}
            color="warning">
            <Alert severity="warning">
              {formatMessage({
                id: 'No file attached — please check that it is not an oversight.'
              })}
            </Alert>
          </ConfirmationDialog>
        </>
      )}
    </div>
  );
};

DocumentSubmission.propTypes = {
  onCancel: PropTypes.func,
  onSuccess: PropTypes.func,
  onDraftStateChange: PropTypes.func
};

// Used from:
// - The Application to add a new document (no initialValues)
// - DocumentEdit to edit a existing document (with initialValues)
const HydratedDocumentSubmission = ({
  initialValues,
  persistedDocument,
  onCancel,
  onSuccess,
  onDraftStateChange,
  allowEntityCreation = true
}) => (
  <DocumentFormProvider
    initialValues={initialValues}
    persistedDocument={persistedDocument}
    allowEntityCreation={allowEntityCreation}>
    <DocumentSubmission
      onCancel={onCancel}
      onSuccess={onSuccess}
      onDraftStateChange={onDraftStateChange}
    />
  </DocumentFormProvider>
);

HydratedDocumentSubmission.propTypes = {
  allowEntityCreation: PropTypes.bool,
  initialValues: defaultDocumentValuesTypes,
  persistedDocument: defaultDocumentValuesTypes,
  onCancel: PropTypes.func,
  onSuccess: PropTypes.func,
  onDraftStateChange: PropTypes.func
};

export default HydratedDocumentSubmission;
