import { validate as isUuid } from 'uuid';
import { authTokenName } from '@/conf/config';
import { getCacheSuffix } from './publicUrl';

const STORAGE_PREFIX = 'grottocenter_personalMarkers_v3';
const storageKey = userId => `${STORAGE_PREFIX}${getCacheSuffix()}_${userId}`;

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

export const cachePersonalMarkers = (userId, markers, authorization) => {
  try {
    // A different tab can sign out while this tab still has a session in Redux.
    const token = localStorage.getItem(authTokenName);
    if (!token || authorization !== `Bearer ${token}`) return;
    localStorage.setItem(storageKey(userId), JSON.stringify(markers));
  } catch {
    // The map still uses the confirmed React Query data if storage is unavailable.
  }
};

export const clearPersonalMarkers = userId => {
  if (userId == null) return;
  try {
    // Previews on the same origin share the login token.
    const accountSuffix = `_${userId}`;
    Object.keys(localStorage).forEach(key => {
      if (
        (key.startsWith(`${STORAGE_PREFIX}_`) ||
          key.startsWith(`${STORAGE_PREFIX}-pr-`)) &&
        key.endsWith(accountSuffix)
      ) {
        localStorage.removeItem(key);
      }
    });
  } catch {
    // Signing out still works if browser storage is unavailable.
  }
};
