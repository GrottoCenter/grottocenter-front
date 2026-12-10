import { Box } from '@mui/material';
import { useRef, useState } from 'react';
import { useController, useWatch } from 'react-hook-form';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { LocalEntranceMarkerIcon } from '@/components/common/Maps/common/Markers/Components/LocalEntranceMarker';
import {
  NUMERIC_FIELD_LIMITS,
  validateNumericRange
} from '@/utils/numericFieldLimits';
import { usePermissions, useNearbyEntrances } from '../../../../hooks';
import SensitivitySection from '../../../common/SensitivitySection';
import CoordinateFormSection from '../utils/CoordinateFormSection';
import { FormSection } from '../utils/FormContainers';
import NumberField from '../utils/NumberField';

// The existing API precision column is a signed smallint, in meters.
const MAX_PRECISION_METERS = 32767;

const EntranceDetail = ({
  control,
  errors,
  getValues,
  onLocationAccuracyChange,
  isNewEntrance = false
}) => {
  const permissions = usePermissions();
  const { formatMessage } = useIntl();

  // Informational only: show existing entrances near the entered coordinates
  // so the user can spot a duplicate before creating one (creation mode only).
  // The map reports its zoom so the hint can be hidden when zoomed out too far.
  const latitude = useWatch({ control, name: 'entrance.latitude' });
  const longitude = useWatch({ control, name: 'entrance.longitude' });
  const [mapZoom, setMapZoom] = useState(null);
  const nearbyEntrances = useNearbyEntrances(
    latitude,
    longitude,
    isNewEntrance,
    mapZoom
  );

  /* useRef to track initial value.
  User can't unmark an entrance. So we need to remember the entrance was not sensitive initially
  to allow the user to mark and unmark it freely before submitting the form
  */
  const values = getValues();
  const initialPrecision = useRef(values.entrance.precision).current;
  const initialIsSensitive = useRef(values.entrance.isSensitive).current;

  // useController rather than a render-prop Controller: the panel needs both
  // fields at once, and nesting two Controllers to reach it reads far worse.
  // No defaultValue on the lock, so an entrance the API returned without one
  // keeps submitting `undefined` and the transformer can still omit the key.
  const { field: sensitiveField } = useController({
    control,
    name: 'entrance.isSensitive',
    defaultValue: false
  });
  const { field: lockField } = useController({
    control,
    name: 'entrance.isSensitiveLocked'
  });
  const isSensitiveLocked = !!lockField.value;

  // The precise location of an already sensitive entrance stays hidden from
  // non-admin users, who therefore can't unrestrict it either.
  const areCoordinatesHidden = !permissions.isAdmin && initialIsSensitive;
  // As for massifs, a lock freezes the sensitivity for everyone. An
  // administrator must explicitly unlock it before changing the value.
  const isLockedForUser = isSensitiveLocked && !permissions.isAdmin;
  const isSensitiveDisabled = isSensitiveLocked || areCoordinatesHidden;

  let sensitivityAlert = null;
  if (isLockedForUser) {
    sensitivityAlert = {
      severity: 'info',
      id: 'An administrator locked the sensitivity of this entrance. It can no longer be changed here.'
    };
  } else if (areCoordinatesHidden) {
    sensitivityAlert = {
      severity: 'info',
      id: 'The location of this entrance is hidden. Only an administrator can lift this restriction.'
    };
  } else if (isSensitiveLocked) {
    sensitivityAlert = {
      severity: 'info',
      id: 'The sensitivity of this entrance is locked. Unlock it to change its sensitivity.'
    };
  }

  return (
    <FormSection title="Location">
      {!areCoordinatesHidden && (
        <CoordinateFormSection
          control={control}
          formLatitudeKey="entrance.latitude"
          formLongitudeKey="entrance.longitude"
          formAccuracyKey="entrance.precision"
          markerIcon={<LocalEntranceMarkerIcon />}
          required
          latitudeError={errors?.entrance?.latitude?.message}
          longitudeError={errors?.entrance?.longitude?.message}
          additionalPositions={nearbyEntrances}
          additionalMarkersLabel={formatMessage({
            id: 'Existing nearby entrances'
          })}
          onZoomChange={setMapZoom}
          onLocationAccuracyChange={onLocationAccuracyChange}
          accuracyField={
            <NumberField
              name="entrance.precision"
              control={control}
              label="Accuracy"
              prefix="±"
              sx={{ flex: 'none', width: '100%' }}
              unit="m"
              isError={!!errors.entrance?.precision}
              helperText={errors.entrance?.precision?.message}
              rules={{
                validate: value =>
                  value == null ||
                  value === '' ||
                  // Preserve the legacy restriction marker when editing a row
                  // that already has it; contributors cannot create new ones.
                  (Number(value) === 0 && initialPrecision === 0) ||
                  validateNumericRange(
                    value,
                    1,
                    MAX_PRECISION_METERS,
                    formatMessage
                  ) === true ||
                  formatMessage(
                    {
                      id: 'Accuracy must be a whole number between 1 and {max} m.'
                    },
                    { max: MAX_PRECISION_METERS }
                  )
              }}
              inputProps={{
                min: 1,
                max: MAX_PRECISION_METERS,
                step: 1,
                inputMode: 'numeric',
                'data-testid': 'entrance-precision'
              }}
            />
          }
        />
      )}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
          mt: 1
        }}>
        <NumberField
          name="entrance.altitude"
          control={control}
          label="Altitude"
          icon="altitude"
          unit="m"
          isError={!!errors.entrance?.altitude}
          min={NUMERIC_FIELD_LIMITS.ALTITUDE.min}
          max={NUMERIC_FIELD_LIMITS.ALTITUDE.max}
        />
      </Box>
      {/* Same panel as the massif form: the rules are identical, so the two
          entities should not look like two different features. */}
      <SensitivitySection
        title="Sensitivity Management"
        explanation={formatMessage({
          id: 'Marking an entrance as sensitive hides its location from everyone except administrators. For more details, see the User Guide.'
        })}
        switchLabel="Sensitive entrance"
        isSensitive={!!sensitiveField.value}
        onSensitiveChange={sensitiveField.onChange}
        isSensitiveDisabled={isSensitiveDisabled}
        showLock={permissions.isAdmin}
        isLocked={isSensitiveLocked}
        onLockChange={lockField.onChange}
        alert={
          sensitivityAlert && {
            severity: sensitivityAlert.severity,
            content: formatMessage({ id: sensitivityAlert.id })
          }
        }
      />
    </FormSection>
  );
};

EntranceDetail.propTypes = {
  errors: PropTypes.shape({
    entrance: PropTypes.shape({
      isSensitive: PropTypes.shape({ message: PropTypes.string }),
      latitude: PropTypes.shape({ message: PropTypes.string }),
      longitude: PropTypes.shape({ message: PropTypes.string }),
      language: PropTypes.shape({ message: PropTypes.string }),
      name: PropTypes.shape({ message: PropTypes.string }),
      altitude: PropTypes.shape({ message: PropTypes.string }),
      precision: PropTypes.shape({ message: PropTypes.string }),
      yearDiscovery: PropTypes.shape({ message: PropTypes.string })
    })
  }),
  control: PropTypes.shape({}),
  getValues: PropTypes.func.isRequired, // React-hook-form getValues() function
  onLocationAccuracyChange: PropTypes.func,
  isNewEntrance: PropTypes.bool
};

export default EntranceDetail;
