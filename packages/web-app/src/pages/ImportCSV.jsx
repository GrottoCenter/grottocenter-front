import { usePageTitle } from '@/hooks/usePageTitle';
import ImportContainer from '../components/appli/ImportCSV/ImportContainer';

const ImportCSV = () => {
  usePageTitle({ messageId: 'CSV Import' });
  return <ImportContainer />;
};

export default ImportCSV;
