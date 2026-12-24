import { useParams, useNavigate } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useMassif } from '../../../hooks';
import MassifEditContainer from './MassifEditContainer';

const MassifEdit = () => {
  const { massifId } = useParams();
  const navigate = useNavigate();
  const { data: massif, isPending, error } = useMassif(massifId);

  usePageTitle({ title: error ? null : massif?.name, isEditing: true });

  return (
    <MassifEditContainer
      isFetching={isPending}
      massif={massif}
      onCancel={() => navigate(`/ui/massifs/${massifId}`)}
    />
  );
};

export default MassifEdit;
