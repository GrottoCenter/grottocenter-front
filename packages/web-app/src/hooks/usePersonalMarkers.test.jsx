import { act, renderHook } from '@testing-library/react';
import {
  addPersonalMarker,
  parsePersonalMarkers,
  personalMarkersStorageKey,
  removePersonalMarker
} from '@/utils/personalMarkers';
import usePersonalMarkers from './usePersonalMarkers';

const firstKey = personalMarkersStorageKey(1);
const marker = { id: 'first', lat: 45.5, lng: 6.5 };
const serialize = markers => JSON.stringify({ version: 1, markers });

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('persists points, updates every consumer and restores after remount', () => {
  const first = renderHook(() => usePersonalMarkers(1));
  const second = renderHook(() => usePersonalMarkers(1));
  let created;
  act(() => {
    created = first.result.current.addMarker({ lat: 0, lng: 0 });
  });
  expect(second.result.current.markers).toEqual([created]);
  first.unmount();
  const restored = renderHook(() => usePersonalMarkers(1));
  expect(restored.result.current.markers).toEqual([created]);
  act(() => restored.result.current.removeMarker(created.id));
  expect(second.result.current.markers).toEqual([]);
});

it('hides points on logout and isolates another account without deleting them', () => {
  localStorage.setItem(firstKey, serialize([marker]));
  const { result, rerender } = renderHook(id => usePersonalMarkers(id), {
    initialProps: 1
  });
  expect(result.current.markers).toEqual([marker]);
  rerender(null);
  expect(result.current.markers).toEqual([]);
  expect(() => result.current.addMarker({ lat: 0, lng: 0 })).toThrow();
  rerender(2);
  expect(result.current.markers).toEqual([]);
  act(() => result.current.addMarker({ lat: 1, lng: 2 }));
  rerender(1);
  expect(result.current.markers).toEqual([marker]);
});

it('observes changes and clearing from another tab', () => {
  const { result } = renderHook(() => usePersonalMarkers(1));
  act(() => {
    localStorage.setItem(firstKey, serialize([marker]));
    window.dispatchEvent(new StorageEvent('storage', { key: firstKey }));
  });
  expect(result.current.markers).toEqual([marker]);
  act(() => {
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
  });
  expect(result.current.markers).toEqual([]);
});

it('discards invalid coordinates and duplicate ids without breaking Leaflet', () => {
  const raw = serialize([
    marker,
    marker,
    { id: 'outside', lat: 91, lng: 6 },
    { id: 'outside-longitude', lat: 45, lng: -181 },
    { id: 'string-coordinate', lat: '45', lng: 6 },
    { id: '', lat: 45, lng: 6 },
    null
  ]);
  expect(parsePersonalMarkers(raw)).toEqual([marker]);
  expect(() =>
    addPersonalMarker(firstKey, { lat: Infinity, lng: 6 })
  ).toThrow();
  expect(() => addPersonalMarker(firstKey, { lat: 45, lng: 181 })).toThrow();
});

it.each(['broken JSON', JSON.stringify({ version: 2, markers: [marker] })])(
  'does not overwrite an unreadable or newer schema (%s)',
  raw => {
    localStorage.setItem(firstKey, raw);
    const { result } = renderHook(() => usePersonalMarkers(1));
    expect(result.current.markers).toEqual([]);
    expect(() => result.current.addMarker({ lat: 45, lng: 6 })).toThrow();
    expect(localStorage.getItem(firstKey)).toBe(raw);
  }
);

it('preserves points and reports an error if storage is full or blocked', () => {
  localStorage.setItem(firstKey, serialize([marker]));
  const { result } = renderHook(() => usePersonalMarkers(1));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Quota exceeded', 'QuotaExceededError');
  });
  expect(() => result.current.addMarker({ lat: 45, lng: 6 })).toThrow();
  expect(() => result.current.removeMarker(marker.id)).toThrow();
  expect(result.current.markers).toEqual([marker]);
  expect(localStorage.getItem(firstKey)).toBe(serialize([marker]));
});

it('never overwrites points when reading storage is blocked', () => {
  localStorage.setItem(firstKey, serialize([marker]));
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError');
  });
  const write = vi.spyOn(Storage.prototype, 'setItem');
  expect(() => removePersonalMarker(firstKey, marker.id)).toThrow();
  expect(write).not.toHaveBeenCalled();
});
