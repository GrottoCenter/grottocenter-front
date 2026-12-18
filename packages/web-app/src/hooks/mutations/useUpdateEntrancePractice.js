import {
  useMutation,
  useMutationState,
  useQueryClient
} from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { apiDelete, apiGet, apiPut } from '@/api/client';
import { notifyPracticeChanges, withPracticeLock } from '@/api/practiceSync';
import { entranceKeys, personKeys } from '@/api/queryKeys';
import { entrancePracticeUrl, getCaverUrl } from '@/conf/apiRoutes';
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
const PRACTICE_CONFLICT = 'E_PRACTICE_CONFLICT';

export const useUpdateEntrancePractice = (
  caverId,
  { isInline = false } = {}
) => {
  const client = useQueryClient();
  const { formatMessage } = useIntl();
  const { onSuccess, onClose, onError, onInfo, onWarning } = useNotification();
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
    mutationFn: ({ entrance, status, previous }) =>
      withPracticeLock(caverId, entrance.id, async () => {
        const url = entrancePracticeUrl(entrance.id, caverId);
        if (status === NONE) {
          // DELETE clears either status. A stale menu must not remove a visit
          // that replaced a goal (or vice versa), even if a tab missed a message.
          const person = await apiGet(`${getCaverUrl}${caverId}`, {
            cache: 'reload'
          });
          if (getPracticeStatus(person, entrance.id) !== previous) {
            client.invalidateQueries({ queryKey: profileKey });
            throw Object.assign(new Error('Entrance practice status changed'), {
              code: PRACTICE_CONFLICT
            });
          }
          return apiDelete(url);
        }
        // The API still calls a personal visit "explored".
        return apiPut(url, {
          status: status === VISITED ? 'explored' : status
        });
      }),
    onError: (error, { entrance, undo }) => {
      // The comment form owns its partial-success warning and retry action.
      if ((isInline && !undo) || error.status === 401) return;
      const name = entrance.name || entrance.id;
      if (error.code === PRACTICE_CONFLICT) {
        onWarning(formatMessage({ id: 'practice.conflict' }, { name }));
        return;
      }
      let id = 'practice.error';
      if (error.status === 429) id = 'Too many requests';
      if (error.body?.code === 'E_GOALS_UNAVAILABLE') id = error.body.code;
      onError(formatMessage({ id }, { name }));
    },
    onSuccess: async (_data, { entrance, status, previousRecord }) => {
      await client.cancelQueries({ queryKey: profileKey });
      client.setQueryData(profileKey, person =>
        applyPracticeStatus(person, entrance, status, previousRecord)
      );
      client.invalidateQueries({ queryKey: entranceKeys.detail(entrance.id) });
    }
  });

  const isPending = entranceId =>
    client.isMutating({
      mutationKey,
      predicate: item =>
        String(item.state.variables.entrance.id) === String(entranceId)
    }) > 0;

  // Undo restores only the successful part of a bulk selection.
  const write = async (changes, undo = false) => {
    const saved = [];
    for (const change of changes) {
      const { entrance, previous, status } = change;
      const current = getPracticeStatus(
        client.getQueryData(profileKey),
        entrance.id
      );
      if (
        isPending(entrance.id) ||
        current !== previous ||
        current === status ||
        !current
      )
        continue;
      try {
        // Serialize the selection to avoid bursting the API rate limit.
        // eslint-disable-next-line no-await-in-loop
        await mutateAsync({
          entrance,
          previous,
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
    if (saved.length) {
      client.invalidateQueries({ queryKey: profileKey });
      notifyPracticeChanges(
        client,
        caverId,
        saved.map(item => item.entrance.id)
      );
    }
    return saved;
  };

  const updateStatus = async (
    selection,
    status,
    { messageId, expectedStatus } = {}
  ) => {
    const entrances = Array.isArray(selection) ? selection : [selection];
    // Comment publication can finish while the entrance menu is still saving.
    // Read the previous status only after that write settles, including on retry.
    if (isInline && isPending(selection.id)) {
      await new Promise(resolve => {
        const unsubscribe = client.getMutationCache().subscribe(() => {
          if (isPending(selection.id)) return;
          unsubscribe();
          resolve();
        });
      });
    }
    // A persistent comment retry can outlive every profile observer and its cache.
    const profile =
      client.getQueryData(profileKey) ??
      (await client.fetchQuery(personQueryOptions(caverId)));
    if (
      Array.isArray(selection) &&
      entrances.length > 0 &&
      entrances.every(
        entrance => getPracticeStatus(profile, entrance.id) === status
      )
    ) {
      onInfo(formatMessage({ id: 'practice.alreadyInList' }));
      return false;
    }
    const saved = await write(
      entrances.map(entrance => {
        const previous =
          expectedStatus ?? getPracticeStatus(profile, entrance.id);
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
          onRetry: async () => {
            const restored = await write(
              saved.map(item => ({
                entrance: item.entrance,
                previousRecord: item.previousRecord,
                previous: item.status,
                status: item.previous
              })),
              true
            );
            if (restored.length === 0) {
              onWarning(formatMessage({ id: 'practice.undoUnavailable' }));
            } else if (restored.length < saved.length) {
              onWarning(
                formatMessage(
                  { id: 'practice.undoPartial' },
                  { restored: restored.length, total: saved.length }
                )
              );
            }
          }
        })
      }
    );
    return true;
  };

  return { updateStatus, savingIds };
};
