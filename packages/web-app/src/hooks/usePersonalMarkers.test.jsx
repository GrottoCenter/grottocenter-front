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
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('persists points, updates every consumer and restores after remount', async () => {
  const first = renderHook(() => usePersonalMarkers(1));
  const second = renderHook(() => usePersonalMarkers(1));
  let created;
  await act(async () => {
    created = await first.result.current.addMarker({ lat: 0, lng: 0 });
  });
  expect(second.result.current.markers).toEqual([created]);
  first.unmount();
  const restored = renderHook(() => usePersonalMarkers(1));
  expect(restored.result.current.markers).toEqual([created]);
  await act(() => restored.result.current.removeMarker(created.id));
  expect(second.result.current.markers).toEqual([]);
});

it('hides points on logout and isolates another account without deleting them', async () => {
  localStorage.setItem(firstKey, serialize([marker]));
  const { result, rerender } = renderHook(id => usePersonalMarkers(id), {
    initialProps: 1
  });
  expect(result.current.markers).toEqual([marker]);
  rerender(null);
  expect(result.current.markers).toEqual([]);
  await expect(result.current.addMarker({ lat: 0, lng: 0 })).rejects.toThrow();
  rerender(2);
  expect(result.current.markers).toEqual([]);
  await act(() => result.current.addMarker({ lat: 1, lng: 2 }));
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

it('discards invalid coordinates and duplicate ids without breaking Leaflet', async () => {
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
  await expect(
    addPersonalMarker(firstKey, { lat: Infinity, lng: 6 })
  ).rejects.toThrow();
  await expect(
    addPersonalMarker(firstKey, { lat: 45, lng: 181 })
  ).rejects.toThrow();
});

it.each(['broken JSON', JSON.stringify({ version: 2, markers: [marker] })])(
  'backs up an unreadable or newer schema and allows placement (%s)',
  async raw => {
    localStorage.setItem(firstKey, raw);
    const { result } = renderHook(() => usePersonalMarkers(1));
    expect(result.current.markers).toEqual([]);
    await expect(result.current.removeMarker(marker.id)).rejects.toThrow();
    let created;
    await act(async () => {
      created = await result.current.addMarker({ lat: 45, lng: 6 });
    });
    expect(localStorage.getItem(`${firstKey}_backup_${created.id}`)).toBe(raw);
    expect(result.current.markers).toEqual([created]);
    expect(localStorage.getItem(firstKey)).toBe(serialize([created]));
  }
);

it('preserves the unreadable value if backing it up fails', async () => {
  localStorage.setItem(firstKey, 'broken JSON');
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
  await expect(
    addPersonalMarker(firstKey, { lat: 45, lng: 6 })
  ).rejects.toThrow('Quota exceeded');
  expect(write).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining(`${firstKey}_backup_`),
    'broken JSON'
  );
  expect(localStorage.getItem(firstKey)).toBe('broken JSON');
});

it('creates unique IDs when randomUUID is unavailable', async () => {
  vi.stubGlobal('crypto', {
    getRandomValues: crypto.getRandomValues.bind(crypto)
  });
  const first = await addPersonalMarker(firstKey, { lat: 45, lng: 6 });
  const second = await addPersonalMarker(firstKey, { lat: 45, lng: 6 });
  expect(first.id).toMatch(/^[a-f0-9]{32}$/);
  expect(second.id).toMatch(/^[a-f0-9]{32}$/);
  expect(first.id).not.toBe(second.id);
  expect(parsePersonalMarkers(localStorage.getItem(firstKey))).toEqual([
    first,
    second
  ]);
});

it('reads and writes inside the same account lock for concurrent edits', async () => {
  localStorage.setItem(firstKey, serialize([marker]));
  let pending = Promise.resolve();
  const request = vi.fn((_key, write) => {
    pending = pending.then(write);
    return pending;
  });
  vi.stubGlobal('navigator', { locks: { request } });

  const [first, second] = await Promise.all([
    addPersonalMarker(firstKey, { lat: 45, lng: 6 }),
    addPersonalMarker(firstKey, { lat: 46, lng: 7 }),
    removePersonalMarker(firstKey, marker.id)
  ]);

  expect(request.mock.calls.map(([key]) => key)).toEqual([
    firstKey,
    firstKey,
    firstKey
  ]);
  expect(parsePersonalMarkers(localStorage.getItem(firstKey))).toEqual([
    first,
    second
  ]);
});

it('preserves points and reports an error if storage is full or blocked', async () => {
  localStorage.setItem(firstKey, serialize([marker]));
  const { result } = renderHook(() => usePersonalMarkers(1));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Quota exceeded', 'QuotaExceededError');
  });
  await expect(result.current.addMarker({ lat: 45, lng: 6 })).rejects.toThrow();
  await expect(result.current.removeMarker(marker.id)).rejects.toThrow();
  expect(result.current.markers).toEqual([marker]);
  expect(localStorage.getItem(firstKey)).toBe(serialize([marker]));
});

it('never overwrites points when reading storage is blocked', async () => {
  localStorage.setItem(firstKey, serialize([marker]));
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError');
  });
  const write = vi.spyOn(Storage.prototype, 'setItem');
  await expect(
    addPersonalMarker(firstKey, { lat: 45, lng: 6 })
  ).rejects.toThrow();
  await expect(removePersonalMarker(firstKey, marker.id)).rejects.toThrow();
  expect(write).not.toHaveBeenCalled();
});
