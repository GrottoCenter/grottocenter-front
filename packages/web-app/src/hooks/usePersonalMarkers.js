import { useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  addPersonalMarker,
  getPersonalMarkersSnapshot,
  parsePersonalMarkers,
  personalMarkersStorageKey,
  removePersonalMarker,
  subscribePersonalMarkers
} from '@/utils/personalMarkers';

const usePersonalMarkers = userId => {
  const key = personalMarkersStorageKey(userId);
  const subscribe = useCallback(
    onChange => subscribePersonalMarkers(key, onChange),
    [key]
  );
  const getSnapshot = useCallback(() => getPersonalMarkersSnapshot(key), [key]);
  const raw = useSyncExternalStore(subscribe, getSnapshot);
  const markers = useMemo(() => {
    try {
      return parsePersonalMarkers(raw);
    } catch {
      return [];
    }
  }, [raw]);
  const addMarker = useCallback(
    coords => addPersonalMarker(key, coords),
    [key]
  );
  const removeMarker = useCallback(id => removePersonalMarker(key, id), [key]);
  return { markers, addMarker, removeMarker };
};

export default usePersonalMarkers;
