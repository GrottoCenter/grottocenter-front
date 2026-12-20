import { useQuery } from '@tanstack/react-query';

import { getCaverUrl } from '../../conf/apiRoutes';
import { apiGet } from '../../api/client';
import { personKeys } from '../../api/queryKeys';
import { STALE } from '../../conf/queryClient';

/**
 * The public profile of a caver / person.
 *
 * Admin flows send the auth header (via apiGet) so the API can widen the
 * returned fields; anonymous consumers get the trimmed public shape.
 *
 * @param {number|string} personId
 * @param {{ staleTime?: number }} [options] `staleTime` overrides the default
 *   freshness window, for views showing counters that change outside the app
 *   (e.g. failed login attempts on the admin user page).
 */
export const personQueryOptions = (
  personId,
  { staleTime = STALE.STANDARD } = {}
) => ({
  queryKey: personKeys.detail(personId),
  queryFn: ({ client, queryKey }) => {
    const url = `${getCaverUrl}${personId}`;
    // After a write a pre-write offline snapshot would undo a confirmed change.
    return client.getQueryState(queryKey)?.isInvalidated
      ? apiGet(url, { cache: 'reload' })
      : apiGet(url);
  },
  enabled: Boolean(personId),
  staleTime
});

export const usePerson = (personId, options) =>
  useQuery(personQueryOptions(personId, options));

export default usePerson;
