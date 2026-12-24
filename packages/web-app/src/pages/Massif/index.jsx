import { useParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import Massif from '../../components/appli/Massif/Massif';
import { useMassif, usePermissions } from '../../hooks';
import {
  Deleted,
  DELETED_ENTITIES
} from '../../components/common/card/Deleted';

const MassifPage = () => {
  const { massifId } = useParams();
  const permissions = usePermissions();

  const {
    data: massif,
    isPending,
    isPaused,
    error,
    refetch
  } = useMassif(massifId);

  usePageTitle({ title: error || massif?.isDeleted ? null : massif?.name });

  return massif?.isDeleted &&
    !permissions.isModerator &&
    !permissions.isAdmin ? (
    <Deleted entityType={DELETED_ENTITIES.massif} entity={massif} />
  ) : (
    <Massif
      key={massifId}
      isLoading={isPending}
      error={error}
      isPaused={isPaused}
      onRetry={refetch}
      massif={massif}
    />
  );
};
export default MassifPage;
