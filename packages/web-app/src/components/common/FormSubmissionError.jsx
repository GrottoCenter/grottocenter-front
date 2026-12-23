import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Alert, AlertTitle, List, ListItem } from '@mui/material';

const FormSubmissionError = ({ error = null, title, onClose }) => {
  const { formatMessage } = useIntl();
  if (!error) return null;

  // Server failures must not expose internal messages or validation metadata.
  const isServerError = error.status >= 500;
  const isRateLimited = error.status === 429;
  const code = error.body?.code ?? error.code;
  let fallbackId = 'An error occurred while saving.';
  if (isServerError) fallbackId = 'A server error occurred';
  else if (isRateLimited) fallbackId = 'Too many requests';
  const fallback = formatMessage({
    id: fallbackId
  });
  const message =
    isServerError || isRateLimited
      ? fallback
      : error.body?.message || error.message || fallback;
  const details = isServerError ? [] : (error.body?.metadata?.details ?? []);
  const detailMessages = [
    ...new Set(
      details
        .map(detail => (typeof detail === 'string' ? detail : detail?.message))
        .filter(Boolean)
    )
  ];

  return (
    <Alert
      severity="error"
      sx={{ my: 1 }}
      onClose={onClose}
      closeText={onClose ? formatMessage({ id: 'Close' }) : undefined}>
      {title && <AlertTitle>{title}</AlertTitle>}
      {code && !isServerError && !isRateLimited
        ? formatMessage({ id: code, defaultMessage: message })
        : message}
      {detailMessages.length > 0 && (
        <List dense disablePadding>
          {detailMessages.map(detail => (
            <ListItem key={detail}>{detail}</ListItem>
          ))}
        </List>
      )}
    </Alert>
  );
};

FormSubmissionError.propTypes = {
  error: PropTypes.shape({
    status: PropTypes.number,
    code: PropTypes.string,
    message: PropTypes.string,
    body: PropTypes.shape({
      code: PropTypes.string,
      message: PropTypes.string,
      metadata: PropTypes.shape({
        details: PropTypes.arrayOf(
          PropTypes.oneOfType([
            PropTypes.string,
            PropTypes.shape({ message: PropTypes.string })
          ])
        )
      })
    })
  }),
  title: PropTypes.node,
  onClose: PropTypes.func
};

export default FormSubmissionError;
