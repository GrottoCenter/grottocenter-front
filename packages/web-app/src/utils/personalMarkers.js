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

const updatePersonalMarkers = async (key, update, backupKey = null) => {
  if (!key) throw new Error('A connected account is required');
  const write = () => {
    // Keep storage access errors separate from unreadable marker data.
    const raw = localStorage.getItem(key);
    let markers;
    try {
      markers = parsePersonalMarkers(raw);
    } catch (error) {
      if (!backupKey) throw error;
      localStorage.setItem(backupKey, raw);
      markers = [];
    }
    localStorage.setItem(
      key,
      JSON.stringify({ version: VERSION, markers: update(markers) })
    );
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: key }));
  };
  if (navigator.locks) {
    await navigator.locks.request(key, write);
  } else {
    // Without Web Locks (for example on a LAN over HTTP), simultaneous tab
    // writes can race. Each write starts from the latest stored value.
    write();
  }
};

const createMarkerId = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');

export const addPersonalMarker = async (key, { lat, lng }) => {
  const marker = { id: createMarkerId(), lat, lng };
  if (!isValidMarker(marker)) throw new Error('Invalid marker coordinates');
  // Use a fresh backup key so another recovery cannot overwrite this copy.
  await updatePersonalMarkers(
    key,
    markers => [...markers, marker],
    `${key}_backup_${marker.id}`
  );
  return marker;
};

export const removePersonalMarker = (key, id) =>
  updatePersonalMarkers(key, markers =>
    markers.filter(marker => marker.id !== id)
  );
