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
  entranceId,
  networkId,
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
    entranceId: entranceId ?? undefined,
    networkId: networkId ?? undefined,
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
export const usePointSuggestions = ({
  query,
  entranceId,
  networkId,
  enabled
}) => {
  const criteria = {
    query: query.trim() || undefined,
    entranceId: entranceId ?? undefined,
    networkId: networkId ?? undefined,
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

const fetchAssociatedPoints = async ({ entranceId, networkId, page, size }) => {
  const filter = networkId != null ? 'networkId' : 'entranceId';
  const id = networkId ?? entranceId;
  const pagination = `page=${page}&size=${size}`;
  const result = await apiGet(
    `${pointsUrl}?${filter}=${encodeURIComponent(id)}&${pagination}`
  );
  const association = networkId != null ? 'network' : 'entrance';
  if (
    result.points.some(
      point =>
        point.association?.type !== association ||
        String(point.association?.id) !== String(id)
    )
  ) {
    throw new Error('Unexpected point association');
  }
  return result;
};

export const useAssociatedPoints = ({
  entranceId = null,
  networkId = null,
  page = 1,
  size = 20,
  enabled = true
}) => {
  const criteria = { entranceId, networkId, page, size };
  return useQuery({
    queryKey: pointKeys.associated(criteria),
    queryFn: () => fetchAssociatedPoints(criteria),
    enabled: enabled && (entranceId != null || networkId != null),
    staleTime: STALE.VOLATILE,
    meta: { errorPresentation: 'inline' }
  });
};

export const usePointPositions = (id, { enabled = true } = {}) =>
  useQuery({
    queryKey: pointKeys.positions(id),

    queryFn: async ({ signal }) => {
      const positions = [];
      let page = 1;
      while (true) {
        // The API total and page length determine whether another page exists.
        // eslint-disable-next-line no-await-in-loop
        const result = await apiGet(
          `${pointPositionsUrl(id)}?page=${page}&size=100`,
          { signal }
        );
        positions.push(...result.positions);
        if (
          !result.positions.length ||
          positions.length >= result.total ||
          result.total == null
        )
          return { ...result, positions };
        page++;
      }
    },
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
