import { pointsUrl } from '@/conf/apiRoutes';
import { apiGet } from './client';
import { pointKeys } from './queryKeys';

const PAGE_SIZE = 100;

// The import resolves a label within one cave, or among detached points.
// GET /points without caveId returns both, so a page may have no matches.
const searchObservationPoints = async ({ query, caveId, exact }, signal) => {
  const matches = [];
  let page = 1;
  let hasMore;
  do {
    const params = new URLSearchParams({ page, size: PAGE_SIZE });
    if (query) params.set('query', query);
    if (caveId != null) params.set('caveId', caveId);
    // The next page depends on how many eligible points this page contained.
    // eslint-disable-next-line no-await-in-loop
    const { points, total } = await apiGet(`${pointsUrl}?${params}`, {
      signal,
      cache: exact ? 'no-store' : undefined
    });
    matches.push(
      ...points.filter(
        point =>
          point.caveId === caveId &&
          !point.isDeleted &&
          (!exact || point.label === query)
      )
    );
    hasMore = points.length > 0 && page * PAGE_SIZE < total;
    page++;
  } while (hasMore && matches.length < (exact ? 2 : 20));
  return matches;
};

export const observationPointQuery = criteria => ({
  queryKey: pointKeys.observation(criteria),
  queryFn: ({ signal }) => searchObservationPoints(criteria, signal),
  meta: { errorPresentation: 'inline' }
});
