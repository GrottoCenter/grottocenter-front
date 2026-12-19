export const hasGeographicCoordinates = (longitude, latitude) =>
  Number.isFinite(longitude) &&
  Math.abs(longitude) <= 180 &&
  Number.isFinite(latitude) &&
  Math.abs(latitude) <= 90;

export const isSurfaceMapPoint = point =>
  point.underground === false &&
  !point.isDeleted &&
  hasGeographicCoordinates(point.longitude, point.latitude);

// Missing association data is not proof that a point is free to attach.
export const isDetachedPoint = point =>
  !point.isDeleted &&
  point.caveId === null &&
  !point.entrance &&
  !point.network;

// Compact map records are [longitude, latitude, underground]. Legacy records
// without explicit classification must not become surface points implicitly.
export const selectSurfacePointCoordinates = coordinates =>
  coordinates
    .filter(
      ([longitude, latitude, underground]) =>
        underground === false && hasGeographicCoordinates(longitude, latitude)
    )
    .map(([longitude, latitude]) => [longitude, latitude]);
