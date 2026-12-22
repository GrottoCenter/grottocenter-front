import { hasGeographicCoordinates } from '@/utils/points';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { sameTarget, targetParams } from '@/components/appli/Point/association';
import {
  pointFormValues,
  pointPayload
} from '@/components/appli/EntitiesForm/Point/pointValues';

export const initialLocation = {
  locationMode: 'existingPoint',
  association: null,
  pointId: null,
  selectedPoint: null,
  legacyLabel: '',
  newPoint: pointFormValues()
};

const isId = value => Number.isSafeInteger(value) && value > 0;
const isTarget = value =>
  isId(value?.id) && ['entrance', 'network'].includes(value.type);

export const isLocationReady = ({
  locationMode,
  pointId,
  selectedPoint,
  association,
  newPoint
}) => {
  if (locationMode === 'caveOnly') return isTarget(association);
  if (locationMode === 'existingPoint')
    return (
      isId(pointId) &&
      selectedPoint?.id === pointId &&
      (!association ||
        (isTarget(association) &&
          sameTarget(selectedPoint.association, association)))
    );
  if (locationMode !== 'newPoint' || !newPoint) return false;
  const point = pointPayload(newPoint);
  return Boolean(
    point.label &&
    point.label.length <= TEXT_LENGTH_LIMITS.ENTITY_NAME &&
    typeof point.underground === 'boolean' &&
    ((!point.underground && !newPoint.association) ||
      isTarget(newPoint.association)) &&
    ((point.underground && point.latitude === undefined) ||
      hasGeographicCoordinates(point.longitude, point.latitude)) &&
    (point.description?.length ?? 0) <= TEXT_LENGTH_LIMITS.POINT_DESCRIPTION
  );
};

// Only an explicit filter constrains an existing point. Never copy its live association.
export const exportLocation = ({
  locationMode,
  newPoint,
  pointId,
  association
}) => {
  if (locationMode === 'newPoint')
    return {
      newPoint: {
        ...pointPayload(newPoint),
        ...targetParams(newPoint.association)
      }
    };
  return {
    ...(locationMode === 'existingPoint' && pointId != null && { pointId }),
    ...targetParams(association)
  };
};

const readTarget = source => {
  if (
    'association' in source ||
    'caveId' in source ||
    ('entranceId' in source && 'networkId' in source)
  )
    throw new Error('Invalid association');
  if (!('entranceId' in source || 'networkId' in source)) return null;
  const type = 'entranceId' in source ? 'entrance' : 'network';
  const id = source[`${type}Id`];
  if (!isId(id)) throw new Error('Invalid association ID');
  return { type, id };
};

export const importLocation = profile => {
  const { pointId, newPoint, pointLabel, latitude, longitude } = profile;
  const association = readTarget(profile);
  const location = { ...initialLocation, association };
  if (pointId != null) {
    if (!isId(pointId) || newPoint != null)
      throw new Error('Invalid point reference');
    return { ...location, pointId };
  }
  const legacyLabel = typeof pointLabel === 'string' ? pointLabel.trim() : '';
  if (newPoint != null) {
    if (
      association ||
      legacyLabel ||
      typeof newPoint.label !== 'string' ||
      typeof newPoint.underground !== 'boolean' ||
      (newPoint.description != null && typeof newPoint.description !== 'string')
    )
      throw new Error('Invalid point creation profile');
    const draft = {
      ...location,
      locationMode: 'newPoint',
      newPoint: {
        ...pointFormValues(newPoint),
        association: readTarget(newPoint),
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
      newPoint: pointFormValues({
        label: legacyLabel,
        association,
        latitude,
        longitude
      })
    };
  }
  return association ? { ...location, locationMode: 'caveOnly' } : location;
};
