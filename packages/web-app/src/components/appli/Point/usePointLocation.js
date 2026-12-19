import { useMemo } from 'react';
import { useCave, useEntrance, usePermissions } from '@/hooks';
import { hasGeographicCoordinates } from '@/utils/points';
import { getPointAssociation } from './association';
import { getLocatedEntrances, getUndergroundLocation } from './location';

const usePointLocation = point => {
  const permissions = usePermissions();
  // #1696 / grottocenter-api#1978: remove legacyCaveId here, its fallback
  // in useCave and its term in hasLocationSource. Call getPointAssociation
  // with point alone. Keep useCave(point.network?.id) for map coordinates,
  // useEntrance for single entrances and the sensitive-location checks.
  const legacyCaveId = !('entrance' in point || 'network' in point)
    ? point.caveId
    : undefined;
  const caveQuery = useCave(point.network?.id ?? legacyCaveId);
  const entranceQuery = useEntrance(point.entrance?.id);
  const cave = caveQuery.data;
  const association = useMemo(
    () => getPointAssociation(point, cave),
    [point, cave]
  );
  const locationQuery = point.entrance ? entranceQuery : caveQuery;
  const relatedEntrances = useMemo(
    () =>
      point.entrance
        ? [entranceQuery.data].filter(Boolean)
        : (cave?.entrances ?? []),
    [point.entrance, entranceQuery.data, cave?.entrances]
  );
  const undergroundLocation = useMemo(
    () => getUndergroundLocation(relatedEntrances, permissions.isAdmin),
    [relatedEntrances, permissions.isAdmin]
  );
  const hasSurfaceLocation =
    point.underground === false &&
    hasGeographicCoordinates(point.longitude, point.latitude);
  const isUnderground = point.underground === true;
  const associatedEntrance =
    association?.type === 'entrance' ? association : null;
  const usesAssociatedLocation =
    isUnderground || (!hasSurfaceLocation && Boolean(associatedEntrance));
  const location = usesAssociatedLocation
    ? undergroundLocation.coordinates
    : hasSurfaceLocation && point;
  const positions = useMemo(() => {
    if (!location) return [];
    const pointPosition = { ...point, ...location };
    if (!hasSurfaceLocation) {
      if (!associatedEntrance) return [pointPosition];
      return [
        {
          ...location,
          id: `entrance-${associatedEntrance.id}`,
          name: associatedEntrance.name ?? `#${associatedEntrance.id}`,
          isEntrance: true
        }
      ];
    }

    const entrances = getLocatedEntrances(relatedEntrances, permissions.isAdmin)
      .filter(entrance => entrance.id != null)
      .map(entrance => ({
        ...entrance,
        id: `entrance-${entrance.id}`,
        isEntrance: true,
        isAtPoint:
          entrance.latitude === pointPosition.latitude &&
          entrance.longitude === pointPosition.longitude,
        name: entrance.name ?? `#${entrance.id}`
      }));
    return [pointPosition, ...entrances];
  }, [
    hasSurfaceLocation,
    location,
    permissions.isAdmin,
    point,
    relatedEntrances,
    associatedEntrance
  ]);
  const hasLocationSource = Boolean(
    point.entrance?.id || point.network?.id || legacyCaveId
  );
  // Even a surface point's own coordinates can reveal a protected entrance.
  // Wait for the visibility check before exposing any location or map link.
  if (hasLocationSource) {
    if (locationQuery.error || locationQuery.isPaused) {
      return { association, failedQuery: locationQuery };
    }
    if (locationQuery.isPending) return { association, isPending: true };
  }

  const { isSensitive } = undergroundLocation;
  if (isSensitive && !permissions.isAdmin)
    return { association, isProtected: true };

  return {
    association,
    hasSurfaceLocation,
    showSensitiveWarning: isSensitive,
    isSensitiveLocked: undergroundLocation.isSensitiveLocked,
    map: location && {
      latitude: location.latitude,
      longitude: location.longitude,
      positions,
      isApproximate: usesAssociatedLocation,
      entityType: hasSurfaceLocation ? 'point' : associatedEntrance?.type,
      entityId: hasSurfaceLocation ? point.id : associatedEntrance?.id
    }
  };
};

export default usePointLocation;
