import { useSearchParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import ImportObservationsWizard from '../components/appli/ImportObservationsWizard';

const ImportObservationsPage = () => {
  usePageTitle({ messageId: 'Import observations' });
  const [searchParams] = useSearchParams();
  const caveIdParam = searchParams.get('caveId');
  const lockedParam = searchParams.get('locked');

  const initialCaveId = caveIdParam ? parseInt(caveIdParam, 10) : null;
  const caveIdLocked = lockedParam === 'true';

  return (
    <ImportObservationsWizard
      initialCaveId={Number.isFinite(initialCaveId) ? initialCaveId : null}
      caveIdLocked={caveIdLocked}
    />
  );
};

export default ImportObservationsPage;
