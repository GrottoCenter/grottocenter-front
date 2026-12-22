import { useSearchParams } from 'react-router-dom';
import { Alert } from '@mui/material';
import { useIntl } from 'react-intl';
import ImportObservationsWizard from '../components/appli/ImportObservationsWizard';

const ImportObservationsPage = () => {
  const [params] = useSearchParams();
  const { formatMessage } = useIntl();
  if (params.get('locked') !== 'true') return <ImportObservationsWizard />;
  const type = params.has('entranceId') ? 'entrance' : 'network';
  const id = Number(params.get(`${type}Id`));
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    (params.has('entranceId') && params.has('networkId'))
  ) {
    return (
      <Alert severity="error">
        {formatMessage({ id: 'points.targetUnavailable' })}
      </Alert>
    );
  }
  return <ImportObservationsWizard lockedTarget={{ type, id }} />;
};

export default ImportObservationsPage;
