import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery
} from '@tanstack/react-query';

import { apiGet } from '@/api/client';
import { useTopoPoc } from '@/pages/TopoPoc/context';
import { pointKeys } from '@/api/queryKeys';
import {
  pointsUrl,
  filePointsUrl,
  pointUrl,
  pointDocumentsUrl,
  pointPositionsUrl,
  getMapPointsCoordinatesUrl
} from '@/conf/apiRoutes';
import { STALE } from '@/conf/queryClient';
import { selectSurfacePointCoordinates } from '@/utils/points';

const makePointsSearchUrl = criteria => {
  const params = new URLSearchParams();
  Object.entries(criteria).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return `${pointsUrl}?${params}`;
};

export const usePoints = ({
  query,
  caveId,
  enabled = true,
  underground,
  country,
  region,
  county,
  city,
  page = 1,
  size = 20
} = {}) => {
  const criteria = {
    caveId: caveId ?? undefined,
    query: query?.trim() || undefined,
    underground,
    country: country?.trim() || undefined,
    region: region?.trim() || undefined,
    county: county?.trim() || undefined,
    city: city?.trim() || undefined,
    page,
    size
  };
  const poc = useTopoPoc();
  return useQuery({
    enabled,
    queryKey: pointKeys.list(criteria),
    queryFn: () =>
      poc ? poc.list(criteria) : apiGet(makePointsSearchUrl(criteria)),
    staleTime: STALE.VOLATILE,
    meta: { errorPresentation: 'inline' }
  });
};

// Keep keyboard and scroll navigation in one list, even for many homonyms.
export const usePointSuggestions = ({ query, caveId, enabled }) => {
  const criteria = {
    query: query.trim() || undefined,
    caveId: caveId ?? undefined,
    size: 20
  };
  return useInfiniteQuery({
    queryKey: pointKeys.suggestions(criteria),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      apiGet(makePointsSearchUrl({ ...criteria, page: pageParam }), { signal }),
    getNextPageParam: (last, pages, page) =>
      last.points.length &&
      pages.reduce((sum, result) => sum + result.points.length, 0) < last.total
        ? page + 1
        : undefined,
    enabled,
    staleTime: STALE.VOLATILE,
    meta: { errorPresentation: 'inline' }
  });
};

export const useFilePoints = (fileId, { enabled = true } = {}) => {
  const poc = useTopoPoc();
  return useQuery({
    queryKey: pointKeys.drawing(fileId),
    queryFn: ({ signal }) =>
      poc ? poc.drawing() : apiGet(filePointsUrl(fileId), { signal }),
    enabled: enabled && Boolean(fileId),
    staleTime: STALE.VOLATILE,
    meta: { errorPresentation: 'inline' }
  });
};

export const usePoint = id => {
  const poc = useTopoPoc();
  return useQuery({
    queryKey: pointKeys.detail(id),
    queryFn: () => (poc ? poc.point(id) : apiGet(pointUrl(id))),
    enabled: id != null && id !== '',
    meta: { errorPresentation: 'inline' },
    staleTime: STALE.STANDARD
  });
};

const fetchAssociatedPoints = async ({
  entranceId,
  networkId,
  legacyCaveId,
  page,
  size
}) => {
  const filter = networkId != null ? 'networkId' : 'entranceId';
  const id = networkId ?? entranceId;
  const pagination = `page=${page}&size=${size}`;
  // Until grottocenter-api#1978 ships, entranceId/networkId are silently
  // ignored. Use the known cave directly to avoid downloading a global page.
  // #1696 / grottocenter-api#1978: delete the entire legacyCaveId block,
  // both argument declarations and the criteria field in useAssociatedPoints.
  // Remove the matching key field in queryKeys.js and argument in Science.
  // Keep the public filter and response check below. Never retry a rejected
  // entranceId/networkId with caveId. Migrate science-points.cy.js to assert
  // entranceId for solo entrances and networkId for networks and members.
  if (legacyCaveId != null) {
    const legacy = await apiGet(
      `${pointsUrl}?caveId=${encodeURIComponent(legacyCaveId)}&${pagination}`
    );
    if (
      legacy.points.some(point => String(point.caveId) !== String(legacyCaveId))
    ) {
      throw new Error('Unexpected point association');
    }
    return legacy;
  }

  const result = await apiGet(
    `${pointsUrl}?${filter}=${encodeURIComponent(id)}&${pagination}`
  );
  const association = networkId != null ? 'network' : 'entrance';
  if (
    result.points.some(point => String(point[association]?.id) !== String(id))
  ) {
    throw new Error('Unexpected point association');
  }
  return result;
};

export const useAssociatedPoints = ({
  entranceId = null,
  networkId = null,
  legacyCaveId = null,
  page = 1,
  size = 20,
  enabled = true
}) => {
  const criteria = { entranceId, networkId, legacyCaveId, page, size };
  return useQuery({
    queryKey: pointKeys.associated(criteria),
    queryFn: () => fetchAssociatedPoints(criteria),
    enabled: enabled && (entranceId != null || networkId != null),
    staleTime: STALE.VOLATILE,
    meta: { errorPresentation: 'inline' }
  });
};

// Product limitation: a point is expected to appear on at most 100 documents.
// Read only the first API page, capped at 100; deliberately no pagination or
// requests for subsequent pages. Revisit this limit if that assumption changes.
// Point details embed only 20 positions, so use this when that preview is partial.
export const usePointPositions = (id, { enabled = true } = {}) =>
  useQuery({
    queryKey: pointKeys.positions(id),
    queryFn: () => apiGet(`${pointPositionsUrl(id)}?page=1&size=100`),
    enabled: enabled && id != null && id !== '',
    staleTime: STALE.STANDARD,
    meta: { errorPresentation: 'inline' }
  });

export const usePointDocuments = (
  id,
  { page = 1, size = 20, enabled = true } = {}
) => {
  const criteria = { page, size };
  const poc = useTopoPoc();
  return useQuery({
    queryKey: pointKeys.documents(id, criteria),
    queryFn: () =>
      poc
        ? poc.documents(id, criteria)
        : apiGet(`${pointDocumentsUrl(id)}?page=${page}&size=${size}`),
    placeholderData: keepPreviousData,
    enabled: enabled && id != null && id !== '',
    staleTime: STALE.STANDARD,
    meta: { errorPresentation: 'inline' }
  });
};

export const useSurfacePointCoordinates = ({ enabled }) =>
  useQuery({
    queryKey: pointKeys.coordinates(),
    queryFn: ({ signal }) =>
      apiGet(
        `${getMapPointsCoordinatesUrl}?sw_lat=-90&sw_lng=-180&ne_lat=90&ne_lng=180&underground=false`,
        { signal }
      ),
    select: selectSurfacePointCoordinates,
    meta: { errorMessageId: 'points.fetchError' },
    enabled,
    staleTime: STALE.VOLATILE
  });
