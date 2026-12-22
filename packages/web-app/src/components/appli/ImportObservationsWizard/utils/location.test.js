import {
  exportLocation,
  importLocation,
  isLocationReady,
  initialLocation
} from './location';

const surface = {
  label: 'Station',
  underground: false,
  latitude: 0,
  longitude: 0,
  description: null
};
const underground = {
  label: 'Station',
  underground: true,
  entranceId: 1,
  description: '**Station**\n\nTest'
};

it.each([
  { newPoint: surface },
  { newPoint: underground },
  { newPoint: { ...surface, networkId: 42 } },
  { newPoint: { ...surface, entranceId: 101 } },
  { networkId: 42 },
  { newPoint: { ...underground, latitude: 0, longitude: 5 } },
  { entranceId: 1 }
])('round trips %o', profile => {
  const context = importLocation(profile);
  expect(isLocationReady(context)).toBe(true);
  expect(exportLocation(context)).toEqual(profile);
});

it.each([
  { pointId: 0 },
  { caveId: null },
  { association: null },
  { entranceId: 101, networkId: 42 },
  { entranceId: null },
  { networkId: 42, newPoint: surface },
  { newPoint: { ...surface, caveId: null } },
  { newPoint: { ...surface, association: { type: 'entrance', id: 101 } } },
  { newPoint: { ...underground, networkId: 42 } },
  { pointId: 2.5 },
  { pointId: '9' },
  { pointId: 1, newPoint: surface },
  { entranceId: 1, newPoint: surface },
  { pointLabel: 'old', newPoint: surface }
])('rejects invalid or mixed references %o', profile => {
  expect(() => importLocation(profile)).toThrow();
});

it.each([
  { ...surface, latitude: '' },
  { ...surface, longitude: 181 },
  { ...surface, latitude: -91 },
  { ...surface, label: ' ' },
  { ...surface, label: 'a'.repeat(201) },
  { ...surface, description: 'a'.repeat(10001) },
  { ...surface, underground: null },
  { label: 'Station', underground: true, association: null },
  { ...surface, association: { pendingEntranceId: 1 } }
])('blocks an incomplete or invalid draft %#', newPoint => {
  expect(isLocationReady({ locationMode: 'newPoint', newPoint })).toBe(false);
});

it('ignores stale fields and waits for live point details', () => {
  const context = importLocation({
    pointId: 9,
    locationMode: 'caveOnly',
    pointLabel: 'old',
    latitude: 2,
    longitude: 3
  });
  expect(isLocationReady(context)).toBe(false);
  expect(
    isLocationReady({ ...context, selectedPoint: { id: 9, association: null } })
  ).toBe(true);
  expect(exportLocation(context)).toEqual({ pointId: 9 });
});

it('checks an explicit cave constraint without leaking the other drafts', () => {
  const context = {
    ...importLocation({ pointId: 9, entranceId: 2 }),
    newPoint: surface,
    selectedPoint: { id: 9, association: { type: 'network', id: 2 } }
  };
  expect(isLocationReady(context)).toBe(false);
  expect(
    isLocationReady({
      ...context,
      selectedPoint: { id: 9, association: { type: 'entrance', id: 2 } }
    })
  ).toBe(true);
  expect(exportLocation(context)).toEqual({ pointId: 9, entranceId: 2 });
  expect(exportLocation({ ...context, locationMode: 'caveOnly' })).toEqual({
    entranceId: 2
  });
  expect(exportLocation({ ...context, locationMode: 'newPoint' })).toEqual({
    newPoint: surface
  });
});

it('never silently converts a legacy label to a cave-only import or a creation', () => {
  const context = importLocation({
    pointLabel: 'Station',
    entranceId: 2,
    locationMode: 'caveOnly'
  });
  expect(context.locationMode).toEqual(initialLocation.locationMode);
  expect(isLocationReady(context)).toBe(false);
  expect(isLocationReady({ ...context, locationMode: 'newPoint' })).toBe(false);
});
