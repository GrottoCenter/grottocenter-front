import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { usePageTitle } from '@/hooks/usePageTitle';
import Entry from '../../components/appli/Entry';
import { useCave, useEntrance, usePermissions } from '../../hooks';
import {
  Deleted,
  DELETED_ENTITIES
} from '../../components/common/card/Deleted';

const EntryPage = () => {
  const { entranceId } = useParams();
  const permissions = usePermissions();
  const { data, isPending, isPaused, error, refetch } = useEntrance(entranceId);

  const name = data?.name?.trim();
  // Browser history can outlive an administrator's access to sensitive locations.
  const city = data?.isSensitive ? null : data?.city?.trim();
  const title = name && city ? `${name} (${city})` : name;
  usePageTitle({ title: error || data?.isDeleted ? null : title });

  const caveSummary = data?.cave;
  const isNetworkEntrance = caveSummary?.entrances?.length > 1;
  // The entrance endpoint can omit exploring organizations from its cave summary.
  const needsExploringOrganizations = !Array.isArray(
    caveSummary?.exploringOrganizations
  );
  const { data: cave } = useCave(
    isNetworkEntrance || needsExploringOrganizations
      ? caveSummary?.id
      : undefined
  );
  const { exploringOrganizations } = cave ?? {};
  const entrance = useMemo(() => {
    if (!needsExploringOrganizations || !exploringOrganizations?.length) {
      return data;
    }
    return { ...data, cave: { ...caveSummary, exploringOrganizations } };
  }, [caveSummary, data, exploringOrganizations, needsExploringOrganizations]);
  const networkDescriptionsCount = isNetworkEntrance
    ? (cave?.descriptions?.length ?? 0)
    : 0;

  return data?.isDeleted && !permissions.isModerator && !permissions.isAdmin ? (
    <Deleted entityType={DELETED_ENTITIES.entrance} entity={data} />
  ) : (
    <Entry
      isLoading={isPending}
      error={error}
      isPaused={isPaused}
      onRetry={refetch}
      entrance={entrance}
      networkDescriptionsCount={networkDescriptionsCount}
    />
  );
};

export default EntryPage;
