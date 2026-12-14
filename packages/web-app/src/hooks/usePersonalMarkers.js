import {
  CancelledError,
  useMutation,
  useQuery,
  useQueryClient
} from '@tanstack/react-query';
import { validate as isUuid } from 'uuid';
import {
  apiAsAccount,
  apiDelete,
  apiGet,
  apiPut,
  getAccountAuthorization
} from '@/api/client';
import { accountKeys } from '@/api/queryKeys';
import { personalMarkerUrl, personalMarkersUrl } from '@/conf/apiRoutes';
import { STALE } from '@/conf/queryClient';
import {
  cachePersonalMarkers,
  isValidPersonalMarker,
  readPersonalMarkers
} from '@/utils/personalMarkers';
import { useOnlineStatus } from './useOnlineStatus';

const toMapMarker = marker => ({
  id: marker?.id,
  lat: marker?.latitude,
  lng: marker?.longitude
});

const usePersonalMarkerMutation = (userId, request, update) => {
  const queryClient = useQueryClient();
  const queryKey = accountKeys.personalMarkers(userId);
  return useMutation({
    mutationKey: queryKey,
    mutationFn: value => {
      if (navigator.onLine === false)
        throw new Error('Personal marker edits require a connection');
      return apiAsAccount(userId, () =>
        request(value, AbortSignal.timeout?.(15000))
      );
    },
    networkMode: 'always',
    retry: false,
    meta: { errorPresentation: 'inline' },
    onSuccess: async (result, value) => {
      // Discard any list request started before the write was confirmed.
      await queryClient.cancelQueries({ queryKey, exact: true });
      const authorization = getAccountAuthorization(userId);
      if (!authorization) return;
      const markers = queryClient.setQueryData(queryKey, current =>
        update(current ?? readPersonalMarkers(userId), result, value)
      );
      cachePersonalMarkers(userId, markers, authorization);
      queryClient.invalidateQueries({ queryKey, exact: true });
    }
  });
};

export const useDeletePersonalMarker = userId =>
  usePersonalMarkerMutation(
    userId,
    async (id, signal) => {
      if (!isUuid(id)) throw new Error('Invalid personal marker ID');
      try {
        return await apiDelete(personalMarkerUrl(id), undefined, { signal });
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },
    (markers, _result, id) => markers.filter(marker => marker.id !== id)
  );

const usePersonalMarkers = userId => {
  const isOnline = useOnlineStatus();
  const { data: markers = [] } = useQuery({
    queryKey: accountKeys.personalMarkers(userId),
    queryFn: async ({ signal }) => {
      const response = await apiAsAccount(userId, () =>
        apiGet(personalMarkersUrl, { signal, cache: 'no-store' })
      );
      if (signal.aborted) throw new CancelledError();
      if (!Array.isArray(response))
        throw new Error('Invalid personal marker list');
      const latest = response.map(toMapMarker).filter(isValidPersonalMarker);
      cachePersonalMarkers(userId, latest, getAccountAuthorization(userId));
      return latest;
    },
    enabled: userId != null && isOnline,
    initialData: () => readPersonalMarkers(userId),
    initialDataUpdatedAt: 0,
    networkMode: 'online',
    staleTime: STALE.VOLATILE,
    refetchOnWindowFocus: true,
    refetchOnReconnect: 'always',
    gcTime: 0,
    meta: { skipErrorNotification: true }
  });
  const { mutateAsync: addMarker, isPending: isAdding } =
    usePersonalMarkerMutation(
      userId,
      async ({ id, lat, lng }, signal) => {
        const response = await apiPut(
          personalMarkerUrl(id),
          { latitude: lat, longitude: lng },
          { signal }
        );
        // The API contract returns a full marker with numeric coordinates on
        // both 201 creation and 200 idempotent replay (same UUID/coordinates).
        if (!isValidPersonalMarker(toMapMarker(response)))
          throw new Error('Invalid personal marker response');
        return response;
      },
      (current, response) => [
        ...current.filter(marker => marker.id !== response.id),
        toMapMarker(response)
      ]
    );
  const { mutateAsync: removeMarker, isPending: isDeleting } =
    useDeletePersonalMarker(userId);
  return { markers, addMarker, removeMarker, isAdding, isDeleting };
};

export default usePersonalMarkers;
