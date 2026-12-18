import {
  useMutation,
  useMutationState,
  useQueryClient
} from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { apiDelete, apiPut } from '@/api/client';
import { entranceKeys, personKeys } from '@/api/queryKeys';
import { entrancePracticeUrl } from '@/conf/apiRoutes';
import { createRetryAction } from '@/components/common/snackbarActions';
import {
  applyPracticeStatus,
  getPracticeStatus,
  getPracticeRecord,
  NONE,
  GOAL,
  VISITED
} from '@/utils/entrancePractice';
import { personQueryOptions } from '../queries/usePerson';
import { useNotification } from '../useNotification';

const successLabels = {
  [GOAL]: 'practice.goalAdded',
  [VISITED]: 'Entrance marked as visited.'
};

export const useUpdateEntrancePractice = (
  caverId,
  { isInline = false } = {}
) => {
  const client = useQueryClient();
  const { formatMessage } = useIntl();
  const { onSuccess, onClose, onError } = useNotification();
  const profileKey = personKeys.detail(caverId);
  const mutationKey = [...profileKey, 'practice'];
  const savingIds = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: item => String(item.state.variables.entrance.id)
  });

  const { mutateAsync } = useMutation({
    mutationKey,
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    mutationFn: ({ entrance, status }) => {
      const url = entrancePracticeUrl(entrance.id, caverId);
      if (status === NONE) return apiDelete(url);
      // The API still calls a personal visit "explored".
      return apiPut(url, { status: status === VISITED ? 'explored' : status });
    },
    onError: (error, { entrance, undo }) => {
      // The comment form owns its partial-success warning and retry action.
      if ((isInline && !undo) || error.status === 401) return;
      let id = 'practice.error';
      if (error.status === 429) id = 'Too many requests';
      if (error.body?.code === 'E_GOALS_UNAVAILABLE') id = error.body.code;
      onError(formatMessage({ id }, { name: entrance.name || entrance.id }));
    },
    onSuccess: async (_data, { entrance, status, previousRecord }) => {
      await client.cancelQueries({ queryKey: profileKey });
      client.setQueryData(profileKey, person =>
        applyPracticeStatus(person, entrance, status, previousRecord)
      );
      client.invalidateQueries({ queryKey: entranceKeys.detail(entrance.id) });
    }
  });

  // One atomic request per entrance. Keep the successful subset of a bulk
  // selection so a single Undo can restore each one's own previous status.
  const write = async (changes, undo = false) => {
    const saved = [];
    for (const change of changes) {
      const { entrance, previous, status } = change;
      const pending = client.isMutating({
        mutationKey,
        predicate: item =>
          String(item.state.variables.entrance.id) === String(entrance.id)
      });
      const current = getPracticeStatus(
        client.getQueryData(profileKey),
        entrance.id
      );
      if (pending || current !== previous || current === status || !current)
        continue;
      try {
        // Serialize the selection to avoid bursting the API rate limit.
        // eslint-disable-next-line no-await-in-loop
        await mutateAsync({
          entrance,
          status,
          undo,
          previousRecord: undo ? change.previousRecord : undefined
        });
        saved.push(change);
      } catch (error) {
        if (changes.length === 1) throw error;
        if (error.status === 401 || error.status === 429) break;
      }
    }
    if (saved.length) client.invalidateQueries({ queryKey: profileKey });
    return saved;
  };

  const updateStatus = async (selection, status, messageId) => {
    const entrances = Array.isArray(selection) ? selection : [selection];
    // A persistent comment retry can outlive every profile observer and its cache.
    const profile =
      client.getQueryData(profileKey) ??
      (await client.fetchQuery(personQueryOptions(caverId)));
    const saved = await write(
      entrances.map(entrance => {
        const previous = getPracticeStatus(profile, entrance.id);
        return {
          entrance,
          status,
          previous,
          previousRecord:
            status === NONE
              ? getPracticeRecord(profile, entrance.id, previous)
              : undefined
        };
      })
    );
    if (!saved.length) return false;
    const { previous } = saved[0];
    const removed =
      previous === GOAL
        ? 'practice.goalRemoved'
        : 'entrance.removedFromVisited';
    const label =
      saved.length > 1 ? 'practice.saved' : (successLabels[status] ?? removed);
    const group = `practice-${caverId}-${saved.map(item => item.entrance.id).join('-')}`;
    // A closing snackbar still occupies its key during the exit animation.
    onClose(`${group}-${previous}`);
    onSuccess(
      formatMessage({ id: messageId ?? label }, { count: saved.length }),
      {
        key: `${group}-${status}`,
        autoHideDuration: 6000,
        action: createRetryAction({
          labelId: messageId ? 'practice.undoStatusChange' : 'Undo',
          onClose,
          onRetry: () =>
            write(
              saved.map(item => ({
                entrance: item.entrance,
                previousRecord: item.previousRecord,
                previous: item.status,
                status: item.previous
              })),
              true
            )
        })
      }
    );
    return true;
  };

  return { updateStatus, savingIds };
};
