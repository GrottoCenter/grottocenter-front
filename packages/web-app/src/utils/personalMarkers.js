import { validate as isUuid } from 'uuid';
import { authTokenName } from '@/conf/config';
import { getCacheSuffix } from './publicUrl';

const STORAGE_PREFIX = 'grottocenter_personalMarkers_v3';
const storageKey = userId => `${STORAGE_PREFIX}${getCacheSuffix()}_${userId}`;

export const isValidPersonalMarker = marker =>
  isUuid(marker?.id) &&
  Number.isFinite(marker.lat) &&
  marker.lat >= -90 &&
  marker.lat <= 90 &&
  Number.isFinite(marker.lng) &&
  marker.lng >= -180 &&
  marker.lng <= 180;

export const readPersonalMarkers = userId => {
  if (userId == null) return [];
  try {
    const markers = JSON.parse(localStorage.getItem(storageKey(userId)));
    if (!Array.isArray(markers)) return [];
    return markers.filter(isValidPersonalMarker);
  } catch {
    return [];
  }
};

export const cachePersonalMarkers = (userId, markers, authorization) => {
  try {
    // A different tab can sign out while this tab still has a session in Redux.
    const token = localStorage.getItem(authTokenName);
    if (!token || authorization !== `Bearer ${token}`) return;
    // Clear-text storage is an accepted risk: user-selected personal markers
    // must remain available offline after a reload or OS-initiated app shutdown.
    // Snapshots are partitioned by account/preview and cleared on sign-out, but
    // are not confidential against profile access or same-origin malicious JS.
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
