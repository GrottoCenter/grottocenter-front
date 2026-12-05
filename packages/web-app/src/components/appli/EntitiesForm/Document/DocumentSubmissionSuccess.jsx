import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button, Stack, Typography } from '@mui/material';
import Alert from '@mui/material/Alert';
import ReplayIcon from '@mui/icons-material/Replay';
import { styled } from '@mui/material/styles';
import AppLink from '@/components/common/AppLink';
import ResponsiveActionRow from '@/components/common/ResponsiveActionRow';

import Translate from '../../../common/Translate';

const CenteredBlock = styled('div')`
  text-align: center;
`;

const DocumentSubmissionSuccess = ({
  isArticle,
  isNewDocument,
  failedFiles = [],
  isLinking = false,
  entranceLinkFailed = false,
  createdDocumentId,
  onRetryEntranceLink,
  onSubmitAnotherArticle,
  onSubmitAnotherDocument,
  onFinish
}) => {
  const { formatMessage } = useIntl();
  const successMessage = isNewDocument
    ? `${formatMessage({
        id: 'Your document has been successfully submitted, thank you!'
      })} ${formatMessage({
        id: 'It will be verified by one of ours moderators.'
      })}`
    : formatMessage({ id: 'Document successfully updated.' });
  const canRecoverLink = entranceLinkFailed && !isLinking;

  return (
    <CenteredBlock>
      {canRecoverLink ? (
        <Alert
          severity="warning"
          sx={{
            textAlign: 'start',
            '& .MuiAlert-message': { flex: 1, minWidth: 0 }
          }}>
          <Stack spacing={1}>
            <Typography variant="body2">
              {formatMessage({ id: 'documentForm.entranceLinkFailed' })}
            </Typography>
            <ResponsiveActionRow>
              {createdDocumentId && (
                <Button
                  component={AppLink}
                  to={`/ui/documents/${createdDocumentId}`}
                  variant="outlined"
                  sx={{ textAlign: 'center' }}>
                  {formatMessage({ id: 'documentForm.openCreatedDocument' })}
                </Button>
              )}
              {onRetryEntranceLink && (
                <Button
                  type="button"
                  onClick={onRetryEntranceLink}
                  variant="contained">
                  {formatMessage({ id: 'Retry' })}
                </Button>
              )}
            </ResponsiveActionRow>
          </Stack>
        </Alert>
      ) : (
        <Alert
          severity={isLinking ? 'info' : 'success'}
          variant="outlined"
          role="status">
          {isLinking
            ? formatMessage({ id: 'documentForm.linkingEntrance' })
            : successMessage}
        </Alert>
      )}
      {failedFiles.length > 0 && (
        <Alert severity="warning" sx={{ mt: 1, textAlign: 'start' }}>
          {formatMessage(
            { id: 'documentForm.failedFiles' },
            { files: failedFiles.join(', ') }
          )}
        </Alert>
      )}

      {isNewDocument && !isLinking && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            mt: 3
          }}>
          {isArticle && (
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                maxWidth: 760
              }}>
              {formatMessage({
                id: 'documentForm.anotherArticlePrefill'
              })}
            </Typography>
          )}

          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              justifyContent: 'center',
              gap: 1,
              width: '100%'
            }}>
            {isArticle && (
              <Button
                color="primary"
                onClick={onSubmitAnotherArticle}
                startIcon={<ReplayIcon />}
                variant="outlined"
                sx={{ width: { xs: '100%', sm: 'auto' } }}>
                <Translate>Add another article</Translate>
              </Button>
            )}
            <Button
              onClick={onSubmitAnotherDocument}
              variant="outlined"
              sx={{ width: { xs: '100%', sm: 'auto' } }}>
              <Translate>Add another document</Translate>
            </Button>
            <Button
              onClick={onFinish}
              variant={
                canRecoverLink && onRetryEntranceLink ? 'outlined' : 'contained'
              }
              sx={{ width: { xs: '100%', sm: 'auto' } }}>
              <Translate>Finish</Translate>
            </Button>
          </Box>
        </Box>
      )}
    </CenteredBlock>
  );
};

DocumentSubmissionSuccess.propTypes = {
  isArticle: PropTypes.bool.isRequired,
  isNewDocument: PropTypes.bool.isRequired,
  failedFiles: PropTypes.arrayOf(PropTypes.string),
  isLinking: PropTypes.bool,
  entranceLinkFailed: PropTypes.bool,
  createdDocumentId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onRetryEntranceLink: PropTypes.func,
  // Only called for articles; keeping it required ensures every form
  // integration wires the complete repeat-submission workflow.
  onSubmitAnotherArticle: PropTypes.func.isRequired,
  onSubmitAnotherDocument: PropTypes.func.isRequired,
  onFinish: PropTypes.func.isRequired
};

export default DocumentSubmissionSuccess;
