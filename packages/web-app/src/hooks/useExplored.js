import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { personKeys } from '@/api/queryKeys';
import {
  useLinkExploredEntrance,
  useUnlinkExploredEntrance
} from './mutations/useExploredEntrance';
import { usePerson } from './queries/usePerson';

/**
 * Manages the "explored" toggle state for an entrance.
 *
 * Exploration is tracked per-entrance: a caver explores specific entrances,
 * not abstract cave entities.
 *
 * @param {number|null} entranceId - The entrance ID to check and toggle.
 * @param {number|null} userId     - The current user ID, or null if not logged in.
 */
const useExplored = ({ entranceId, userId }) => {
  const [confirmed, setConfirmed] = useState(null);
  const requestsInFlight = useRef(new Set());
  const explorationKey = `${userId}-${entranceId}`;
  const queryClient = useQueryClient();
  const personQuery = usePerson(userId);
  const { data: person } = personQuery;
  const linkMutation = useLinkExploredEntrance();
  const unlinkMutation = useUnlinkExploredEntrance();

  // Show the confirmed write while the invalidated profile is being fetched.
  // A new profile also reflects changes made elsewhere, such as via comments.
  const isExplored =
    confirmed?.key === explorationKey && confirmed.person === person
      ? confirmed.isExplored
      : (person?.exploredEntrances ?? []).some(
          entrance => String(entrance?.id) === String(entranceId)
        );

  const updateExplored = async shouldBeExplored => {
    if (requestsInFlight.current.has(explorationKey)) return false;
    requestsInFlight.current.add(explorationKey);
    try {
      const mutation = shouldBeExplored ? linkMutation : unlinkMutation;
      await mutation.mutateAsync({ entranceId, caverId: userId });
      setConfirmed({
        key: explorationKey,
        person: queryClient.getQueryData(personKeys.detail(userId)),
        isExplored: shouldBeExplored
      });
      return true;
    } finally {
      requestsInFlight.current.delete(explorationKey);
    }
  };

  const isExploredLoading = [linkMutation, unlinkMutation].some(
    ({ isPending, variables }) =>
      isPending &&
      variables?.entranceId === entranceId &&
      variables?.caverId === userId
  );

  return {
    isExplored: person ? isExplored : null,
    isExploredLoading,
    isProfileError: !person && personQuery.isError && !personQuery.isFetching,
    retryProfile: personQuery.refetch,
    updateExplored
  };
};

export { useExplored };
