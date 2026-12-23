import { useSearchParams } from 'react-router-dom';
import { Alert } from '@mui/material';
import { useIntl } from 'react-intl';
import { readPointTarget } from '@/components/appli/Point/association';
import ImportObservationsWizard from '../components/appli/ImportObservationsWizard';

const ImportObservationsPage = () => {
  const [params] = useSearchParams();
  const { formatMessage } = useIntl();
  if (params.get('locked') !== 'true') return <ImportObservationsWizard />;
  const lockedTarget = readPointTarget(params);
  if (!lockedTarget) {
    return (
      <Alert severity="error">
        {formatMessage({ id: 'points.targetUnavailable' })}
      </Alert>
    );
  }
  return <ImportObservationsWizard lockedTarget={lockedTarget} />;
};

export default ImportObservationsPage;
