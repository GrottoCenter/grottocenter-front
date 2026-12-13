import { Box, Button, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';

import Alert from '@/components/common/Alert';
import AppLink from '@/components/common/AppLink';
import { documentValidationIcons } from '@/components/common/documentValidationIcons';
import { DocumentPropTypes } from '@/types/document.type';
import {
  getDocumentModerationStatus,
  getDocumentValidationBadge
} from '@/utils/documentValidationStatus';

const PENDING_MESSAGES = {
  pending: 'documentModeration.pendingCreation',
  modificationPending:
    'A moderator needs to validate the last modification before being able to edit the document again.'
};

const DocumentModerationNotice = ({ document, canOpenValidation }) => {
  const { formatMessage } = useIntl();
  const status = getDocumentModerationStatus(document);
  const badge = getDocumentValidationBadge(status);
  if (!badge || document.isDeleted) return null;

  const isRejected = status === 'rejected';
  const { dateValidation, validatorComment } = document;
  const date =
    typeof dateValidation === 'string' ? Date.parse(dateValidation) : NaN;

  return (
    <Alert
      data-testid="document-moderation-notice"
      severity={badge.severity}
      icon={documentValidationIcons[status]}
      title={formatMessage({
        id: isRejected ? 'documentModeration.rejected' : badge.label
      })}
      content={
        isRejected ? (
          <Box sx={{ overflowWrap: 'anywhere' }}>
            {validatorComment?.trim() && (
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                {formatMessage(
                  { id: 'documentModeration.rejectionReason' },
                  { comment: validatorComment }
                )}
              </Typography>
            )}
            {Number.isFinite(date) && (
              <Typography variant="body2">
                {formatMessage(
                  { id: 'documentModeration.decisionDate' },
                  { date }
                )}
              </Typography>
            )}
          </Box>
        ) : (
          formatMessage({ id: PENDING_MESSAGES[status] })
        )
      }
      action={
        canOpenValidation ? (
          <Button
            component={AppLink}
            to="/ui/documents/validation"
            color="inherit"
            variant="outlined"
            size="small"
            sx={{ alignSelf: 'center', textAlign: 'center' }}>
            {formatMessage({ id: 'Document validation' })}
          </Button>
        ) : undefined
      }
    />
  );
};

DocumentModerationNotice.propTypes = {
  document: DocumentPropTypes.isRequired,
  canOpenValidation: PropTypes.bool.isRequired
};

export default DocumentModerationNotice;
