import {
  CancelledError,
  useMutation,
  useQuery,
  useQueryClient
} from '@tanstack/react-query';
import { validate as isUuid } from 'uuid';
import { postLogout } from '@/actions/Login';
import { apiDelete, apiGet, apiPut } from '@/api/client';
import { accountKeys } from '@/api/queryKeys';
import { personalMarkerUrl, personalMarkersUrl } from '@/conf/apiRoutes';
import store from '@/store';
import {
  cachePersonalMarkers,
  readPersonalMarkers
} from '@/utils/personalMarkers';
import { useOnlineStatus } from './useOnlineStatus';

const accountAuthorization = userId => {
  if (userId == null) return undefined;
  const { authTokenDecoded, authorizationHeader } = store.getState().login;
  return authTokenDecoded?.id === userId
    ? authorizationHeader?.Authorization
    : undefined;
};

const requestAsAccount = async (userId, request) => {
  const authorization = accountAuthorization(userId);
  if (!authorization) throw new CancelledError();
  try {
    const response = await request();
    if (accountAuthorization(userId) !== authorization)
      throw new CancelledError();
    return response;
  } catch (error) {
    if (accountAuthorization(userId) !== authorization)
      throw new CancelledError();
    if (error.status === 401) {
      store.dispatch(postLogout());
      throw new CancelledError();
    }
    throw error;
  }
};

const toMapMarker = ({ id, latitude, longitude }) => ({
  id,
  lat: latitude,
  lng: longitude
});

const usePersonalMarkerMutation = (userId, request, update) => {
  const queryClient = useQueryClient();
  const queryKey = accountKeys.personalMarkers(userId);
  return useMutation({
    mutationKey: queryKey,
    mutationFn: value => {
      if (navigator.onLine === false)
        throw new Error('Personal marker edits require a connection');
      return requestAsAccount(userId, () =>
        request(value, AbortSignal.timeout?.(15000))
      );
    },
    networkMode: 'always',
    retry: false,
    meta: { errorPresentation: 'inline' },
    onSuccess: async (result, value) => {
      // Discard any list request started before the write was confirmed.
      await queryClient.cancelQueries({ queryKey, exact: true });
      const authorization = accountAuthorization(userId);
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
      const response = await requestAsAccount(userId, () =>
        apiGet(personalMarkersUrl, { signal, cache: 'no-store' })
      );
      if (signal.aborted) throw new CancelledError();
      const latest = response.map(toMapMarker);
      cachePersonalMarkers(userId, latest, accountAuthorization(userId));
      return latest;
    },
    enabled: userId != null && isOnline,
    initialData: () => readPersonalMarkers(userId),
    initialDataUpdatedAt: 0,
    networkMode: 'online',
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    gcTime: 0,
    meta: { skipErrorNotification: true }
  });
  const { mutateAsync: addMarker, isPending: isAdding } =
    usePersonalMarkerMutation(
      userId,
      ({ id, lat, lng }, signal) =>
        apiPut(
          personalMarkerUrl(id),
          { latitude: lat, longitude: lng },
          { signal }
        ),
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
