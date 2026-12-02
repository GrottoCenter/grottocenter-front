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
  const requestInFlight = useRef(false);
  const queryClient = useQueryClient();
  const personQuery = usePerson(userId);
  const { data: person } = personQuery;
  const linkMutation = useLinkExploredEntrance();
  const unlinkMutation = useUnlinkExploredEntrance();

  // Show the confirmed write while the invalidated profile is being fetched.
  // A new profile also reflects changes made elsewhere, such as via comments.
  const isExplored =
    confirmed && confirmed.person === person
      ? confirmed.isExplored
      : (person?.exploredEntrances ?? []).some(
          entrance => String(entrance?.id) === String(entranceId)
        );

  const updateExplored = async shouldBeExplored => {
    if (requestInFlight.current) return false;
    requestInFlight.current = true;
    try {
      const mutation = shouldBeExplored ? linkMutation : unlinkMutation;
      await mutation.mutateAsync({ entranceId, caverId: userId });
      setConfirmed({
        person: queryClient.getQueryData(personKeys.detail(userId)),
        isExplored: shouldBeExplored
      });
      return true;
    } finally {
      requestInFlight.current = false;
    }
  };

  return {
    isExplored: person ? isExplored : null,
    isExploredLoading: linkMutation.isPending || unlinkMutation.isPending,
    isProfileError: !person && personQuery.isError && !personQuery.isFetching,
    retryProfile: personQuery.refetch,
    updateExplored
  };
};

export { useExplored };
