import { validate as isUuid } from 'uuid';
import { getCacheSuffix } from './publicUrl';

const storageKey = userId =>
  `grottocenter_personalMarkers_v3${getCacheSuffix()}_${userId}`;

export const readPersonalMarkers = userId => {
  if (userId == null) return [];
  try {
    const markers = JSON.parse(localStorage.getItem(storageKey(userId)));
    if (!Array.isArray(markers)) return [];
    return markers.filter(
      marker =>
        isUuid(marker?.id) &&
        Number.isFinite(marker.lat) &&
        marker.lat >= -90 &&
        marker.lat <= 90 &&
        Number.isFinite(marker.lng) &&
        marker.lng >= -180 &&
        marker.lng <= 180
    );
  } catch {
    return [];
  }
};

export const cachePersonalMarkers = (userId, markers) => {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(markers));
  } catch {
    // The map still uses the confirmed React Query data if storage is unavailable.
  }
};
