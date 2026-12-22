import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import { useIntl } from 'react-intl';
import EntityId from '@/components/common/EntityId';
import {
  ANOMALY_STATUSES,
  DOCUMENT_PROCESS_STATUSES
} from '@/utils/documentProcessResults';

const ProcessResults = ({ batches, onEdit }) => {
  const { formatMessage } = useIntl();
  const anomalyBatches = batches.filter(batch =>
    batch.results.some(result => ANOMALY_STATUSES.includes(result.status))
  );
  if (!anomalyBatches.length) return null;
  return (
    <Box data-testid="document-process-results" sx={{ my: 1 }}>
      {anomalyBatches.map(batch => (
        <Box key={batch.key} sx={{ mb: 1 }}>
          {batch.results
            .filter(result => ANOMALY_STATUSES.includes(result.status))
            .map(result => (
              <Alert
                key={result.id}
                severity={
                  ['error', 'indeterminate'].includes(result.status)
                    ? 'error'
                    : 'warning'
                }
                data-testid={`document-process-result-${result.id}`}
                sx={{ mb: 0.5, overflowWrap: 'anywhere' }}>
                <Typography component="p">
                  <EntityId id={result.id} label={result.title} />
                  {result.title ? ` — ${result.title}` : ''}
                  {' — '}
                  {formatMessage(
                    { id: `documentProcess.count.${result.status}` },
                    { count: 1 }
                  )}
                </Typography>
                {result.code === 'POSITION_STRATEGY_REQUIRED' && (
                  <Typography>
                    {formatMessage({ id: 'POSITION_STRATEGY_REQUIRED' })}{' '}
                    <Button size="small" onClick={() => onEdit(result.id)}>
                      {formatMessage({ id: 'Edit' })} #{result.metadata.fileId}
                    </Button>
                  </Typography>
                )}
                {!result.code &&
                  (result.status === 'error'
                    ? formatMessage({ id: 'processDocumentsGenericError' })
                    : result.reason)}
                {['error', 'indeterminate'].includes(result.status) && (
                  <Typography component="p">
                    {formatMessage({ id: 'documentProcess.noAutomaticRetry' })}
                  </Typography>
                )}
              </Alert>
            ))}
        </Box>
      ))}
    </Box>
  );
};

export const processBatchesPropType = PropTypes.arrayOf(
  PropTypes.shape({
    key: PropTypes.number.isRequired,
    results: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.number.isRequired,
        status: PropTypes.oneOf(DOCUMENT_PROCESS_STATUSES).isRequired,
        title: PropTypes.string,
        code: PropTypes.string,
        metadata: PropTypes.shape({ fileId: PropTypes.number }),
        reason: PropTypes.string
      })
    ).isRequired
  })
);

ProcessResults.propTypes = {
  onEdit: PropTypes.func.isRequired,
  batches: processBatchesPropType.isRequired
};

export default ProcessResults;
