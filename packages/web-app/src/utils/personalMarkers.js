import { getCacheSuffix } from './publicUrl';

const CHANGE_EVENT = 'grottocenter_personalMarkersChanged';
const VERSION = 1;

export const personalMarkersStorageKey = userId =>
  userId == null
    ? null
    : `grottocenter_personalMarkers_v${VERSION}${getCacheSuffix()}_${userId}`;

const isValidMarker = marker =>
  marker !== null &&
  typeof marker === 'object' &&
  typeof marker.id === 'string' &&
  marker.id.length > 0 &&
  Number.isFinite(marker.lat) &&
  marker.lat >= -90 &&
  marker.lat <= 90 &&
  Number.isFinite(marker.lng) &&
  marker.lng >= -180 &&
  marker.lng <= 180;

export const parsePersonalMarkers = raw => {
  if (raw === null) return [];
  const stored = JSON.parse(raw);
  if (stored?.version !== VERSION || !Array.isArray(stored.markers)) {
    throw new Error('Invalid personal markers storage');
  }
  const ids = new Set();
  return stored.markers.filter(marker => {
    if (!isValidMarker(marker) || ids.has(marker.id)) return false;
    ids.add(marker.id);
    return true;
  });
};

export const getPersonalMarkersSnapshot = key => {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const subscribePersonalMarkers = (key, onChange) => {
  const handleStorage = event => {
    if (event.key === key || event.key === null) onChange();
  };
  const handleChange = event => {
    if (event.detail === key) onChange();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(CHANGE_EVENT, handleChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(CHANGE_EVENT, handleChange);
  };
};

const updatePersonalMarkers = (key, update) => {
  if (!key) throw new Error('A connected account is required');
  // Read directly here: a blocked read must not overwrite existing points.
  const markers = parsePersonalMarkers(localStorage.getItem(key));
  const next = update(markers);
  localStorage.setItem(
    key,
    JSON.stringify({ version: VERSION, markers: next })
  );
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
};

export const addPersonalMarker = (key, coords) => {
  const marker = { id: crypto.randomUUID(), lat: coords.lat, lng: coords.lng };
  if (!isValidMarker(marker)) throw new Error('Invalid marker coordinates');
  updatePersonalMarkers(key, markers => [...markers, marker]);
  return marker;
};

export const removePersonalMarker = (key, id) =>
  updatePersonalMarkers(key, markers =>
    markers.filter(marker => marker.id !== id)
  );
