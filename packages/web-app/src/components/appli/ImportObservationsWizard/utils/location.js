import { hasGeographicCoordinates } from '@/utils/points';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { pointPayload } from '@/components/appli/EntitiesForm/Point/pointValues';

export const initialLocation = {
  locationMode: 'existingPoint',
  caveId: null,
  pointId: null,
  selectedPoint: null,
  pointCaveId: null,
  legacyLabel: '',
  newPoint: {
    label: '',
    description: '',
    underground: null,
    caveId: null,
    latitude: '',
    longitude: ''
  }
};

const isId = value => Number.isSafeInteger(value) && value > 0;

export const isLocationReady = context => {
  const { locationMode, pointId, selectedPoint, pointCaveId, newPoint } =
    context;
  if (locationMode === 'caveOnly') return isId(context.caveId);
  if (locationMode === 'existingPoint')
    return (
      isId(pointId) &&
      selectedPoint?.id === pointId &&
      (pointCaveId == null || selectedPoint.caveId === pointCaveId)
    );
  if (locationMode !== 'newPoint' || !newPoint) return false;
  const point = pointPayload(newPoint);
  return Boolean(
    point.label &&
    point.label.length <= TEXT_LENGTH_LIMITS.ENTITY_NAME &&
    typeof point.underground === 'boolean' &&
    ((!point.underground && point.caveId == null) || isId(point.caveId)) &&
    ((point.underground && point.latitude === undefined) ||
      hasGeographicCoordinates(point.longitude, point.latitude)) &&
    (point.description?.length ?? 0) <= TEXT_LENGTH_LIMITS.POINT_DESCRIPTION
  );
};

// Only the active draft is ever sent. pointCaveId is an explicit constraint,
// never a copy of the cave returned by GET /points/:id.
export const exportLocation = context => {
  if (context.locationMode === 'newPoint')
    return { newPoint: pointPayload(context.newPoint) };
  if (context.locationMode === 'caveOnly') return { caveId: context.caveId };
  return {
    pointId: context.pointId,
    ...(context.pointCaveId != null && { caveId: context.pointCaveId })
  };
};

export const importLocation = ({
  pointId,
  caveId,
  newPoint,
  pointLabel,
  latitude,
  longitude
}) => {
  if ([pointId, caveId, newPoint?.caveId].some(id => id != null && !isId(id))) {
    throw new Error('Invalid location ID');
  }
  const location = { ...initialLocation, caveId: caveId ?? null };
  if (pointId != null && newPoint == null) {
    return { ...location, pointId, pointCaveId: caveId ?? null };
  }
  const legacyLabel = typeof pointLabel === 'string' ? pointLabel.trim() : '';
  if (newPoint != null) {
    if (
      pointId != null ||
      caveId != null ||
      legacyLabel ||
      typeof newPoint.label !== 'string' ||
      typeof newPoint.underground !== 'boolean' ||
      (newPoint.description != null && typeof newPoint.description !== 'string')
    ) {
      throw new Error('Invalid point creation profile');
    }
    const draft = {
      ...location,
      locationMode: 'newPoint',
      newPoint: {
        label: newPoint.label,
        underground: newPoint.underground,
        description: newPoint.description ?? '',
        caveId: newPoint.caveId ?? null,
        latitude: newPoint.latitude ?? '',
        longitude: newPoint.longitude ?? '',
        includeUndergroundCoordinates:
          newPoint.underground &&
          (newPoint.latitude != null || newPoint.longitude != null)
      }
    };
    if (!isLocationReady(draft)) throw new Error('Invalid point');
    return draft;
  }
  if (legacyLabel) {
    // Preserve user-entered values, but never resolve a name to an ID or infer a type.
    return {
      ...location,
      legacyLabel,
      pointCaveId: caveId ?? null,
      newPoint: {
        ...initialLocation.newPoint,
        label: legacyLabel,
        caveId: caveId ?? null,
        latitude: latitude ?? '',
        longitude: longitude ?? ''
      }
    };
  }
  return caveId == null ? location : { ...location, locationMode: 'caveOnly' };
};
