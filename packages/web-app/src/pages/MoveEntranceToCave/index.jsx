import { useSearchParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import MoveEntranceToCave from '../../components/appli/MoveEntranceToCave';

const MoveEntranceToCavePage = () => {
  const [searchParams] = useSearchParams();
  const isDetach = searchParams.get('mode') === 'detach';
  const title = usePageTitle({
    messageId: isDetach ? 'Detach the entrance' : 'Attach the entrance'
  });
  return <MoveEntranceToCave title={title} isDetach={isDetach} />;
};

export default MoveEntranceToCavePage;
