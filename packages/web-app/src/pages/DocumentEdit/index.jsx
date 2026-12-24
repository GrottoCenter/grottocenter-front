import PropTypes from 'prop-types';
import { Alert, Button, Skeleton, Stack } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { useIntl } from 'react-intl';
import FetchErrorState from '@/components/common/FetchErrorState';
import { prepareDocumentEdit } from '@/utils/documentModeration';
import { usePageTitle } from '@/hooks/usePageTitle';
import DocumentSubmission from '../../components/appli/EntitiesForm/Document';
import { useDocument } from '../../hooks';
import Layout from '../../components/common/Layouts/Fixed/FixedContent';

const DocumentEdit = ({
  onSuccessfulUpdate,
  onCancel,
  onDraftStateChange,
  id,
  requireUpdate = false,
  allowEntityCreation = true
}) => {
  const { documentId: documentIdFromRoute } = useParams();
  const documentId = documentIdFromRoute || id;
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const {
    data: details,
    isPending,
    error,
    isPaused,
    refetch
  } = useDocument(documentId, { requireUpdate });
  const currentQuery = useDocument(requireUpdate ? documentId : null);

  usePageTitle({
    title: documentIdFromRoute && !error ? details?.title : null,
    isEditing: true
  });

  // Either the parent (DocumentValidation modal) handles the success — closing
  // the modal — or we navigate to the freshly saved document. DocumentSubmission
  // fires this once when useUpdateDocument reports isSuccess.
  const handleSuccess = () => {
    if (onSuccessfulUpdate) onSuccessfulUpdate();
    else navigate(`/ui/documents/${documentId}`);
  };

  let content;
  if (
    (!details?.id && (error || isPaused)) ||
    (requireUpdate &&
      !currentQuery.data?.id &&
      (currentQuery.error || currentQuery.isPaused))
  ) {
    content = (
      <FetchErrorState
        error={error || currentQuery.error}
        isPaused={isPaused || currentQuery.isPaused}
        messageId="Error, the document data you are looking for is not available."
        onRetry={() => {
          refetch();
          if (requireUpdate) currentQuery.refetch();
        }}
      />
    );
  } else if (
    isPending ||
    !details?.id ||
    (requireUpdate && currentQuery.isPending)
  ) {
    content = (
      <Stack spacing={2} aria-busy="true">
        <Skeleton variant="rounded" height={48} />
        <Skeleton variant="rounded" height={56} />
        <Skeleton variant="rounded" height={104} />
      </Stack>
    );
  } else if (requireUpdate && details.newFiles?.length) {
    // Saving a pending snapshot with uploaded files would drop those files.
    content = (
      <Stack spacing={1}>
        <Alert severity="info">
          {formatMessage({ id: 'documentModeration.pendingFilesEdit' })}
        </Alert>
        <Button onClick={onCancel}>{formatMessage({ id: 'Cancel' })}</Button>
      </Stack>
    );
  } else {
    content = (
      <DocumentSubmission
        key={documentId}
        allowEntityCreation={allowEntityCreation}
        persistedDocument={requireUpdate ? currentQuery.data : undefined}
        initialValues={
          requireUpdate
            ? prepareDocumentEdit(currentQuery.data, details)
            : details
        }
        onCancel={onCancel}
        onDraftStateChange={onDraftStateChange}
        onSuccess={handleSuccess}
      />
    );
  }

  return documentIdFromRoute ? (
    <Layout title={formatMessage({ id: 'Edit document' })} content={content} />
  ) : (
    content
  );
};

DocumentEdit.propTypes = {
  onSuccessfulUpdate: PropTypes.func,
  onCancel: PropTypes.func,
  onDraftStateChange: PropTypes.func,
  id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  requireUpdate: PropTypes.bool,
  allowEntityCreation: PropTypes.bool
};

export default DocumentEdit;
