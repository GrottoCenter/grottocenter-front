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
  description: null,
  caveId: null
};
const underground = {
  label: 'Station',
  underground: true,
  caveId: 1,
  description: '**Station**\n\nTest'
};

it.each([
  { newPoint: surface },
  { newPoint: underground },
  { newPoint: { ...underground, latitude: 0, longitude: 5 } },
  { caveId: 1 }
])('round trips %o', profile => {
  const context = importLocation(profile);
  expect(isLocationReady(context)).toBe(true);
  expect(exportLocation(context)).toEqual(profile);
});

it.each([
  { pointId: 0 },
  { pointId: 2.5 },
  { pointId: '9' },
  { pointId: 1, newPoint: surface },
  { caveId: 1, newPoint: surface },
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
  { ...underground, caveId: null }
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
    isLocationReady({ ...context, selectedPoint: { id: 9, caveId: null } })
  ).toBe(true);
  expect(exportLocation(context)).toEqual({ pointId: 9 });
});

it('checks an explicit cave constraint without leaking the other drafts', () => {
  const context = {
    ...importLocation({ pointId: 9, caveId: 7 }),
    newPoint: surface,
    selectedPoint: { id: 9, caveId: 2 }
  };
  expect(isLocationReady(context)).toBe(false);
  expect(exportLocation(context)).toEqual({ pointId: 9, caveId: 7 });
  expect(exportLocation({ ...context, locationMode: 'caveOnly' })).toEqual({
    caveId: 7
  });
  expect(exportLocation({ ...context, locationMode: 'newPoint' })).toEqual({
    newPoint: surface
  });
});

it('never silently converts a legacy label to a cave-only import or a creation', () => {
  const context = importLocation({
    pointLabel: 'Station',
    caveId: 2,
    locationMode: 'caveOnly'
  });
  expect(context.locationMode).toEqual(initialLocation.locationMode);
  expect(isLocationReady(context)).toBe(false);
  expect(isLocationReady({ ...context, locationMode: 'newPoint' })).toBe(false);
});
