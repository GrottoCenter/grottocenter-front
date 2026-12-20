import { useEffect, useMemo } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { Alert, Box, FormControlLabel, Radio, RadioGroup } from '@mui/material';
import { SET_CONTEXT } from '@/actions/Observations/importWizard';
import { useCave } from '@/hooks';
import CaveAutoCompleteSearch from '@/components/common/AutoCompleteSearch/CaveAutoCompleteSearch';
import PointFields from '@/components/appli/EntitiesForm/Point/PointFields';
import { pointDraft } from '@/components/appli/EntitiesForm/Point/pointValues';
import ObservationPointSelect from './ObservationPointSelect';

const formType = PropTypes.shape({
  control: PropTypes.shape({ register: PropTypes.func.isRequired }).isRequired,
  setValue: PropTypes.func.isRequired
}).isRequired;

const NewPoint = ({ caveIdLocked, form: { control, setValue } }) => {
  const dispatch = useDispatch();
  const draft = useSelector(state => state.importWizard.context.newPoint);
  const values = useWatch({
    control,
    compute: ({ label, underground, cave, latitude, longitude, description }) =>
      pointDraft({ label, underground, cave, latitude, longitude, description })
  });
  const { includeUndergroundCoordinates } = draft;
  useEffect(() => {
    dispatch({
      type: SET_CONTEXT,
      context: {
        newPoint: { ...values, includeUndergroundCoordinates }
      }
    });
  }, [dispatch, values, includeUndergroundCoordinates]);
  return (
    <PointFields
      control={control}
      setValue={setValue}
      initialCaveId={draft.caveId}
      caveIdLocked={caveIdLocked}
      requireClassification
      includeUndergroundCoordinates={includeUndergroundCoordinates}
    />
  );
};
NewPoint.propTypes = { form: formType, caveIdLocked: PropTypes.bool };

const ObservationLocation = ({ initialCaveId, caveIdLocked, form }) => {
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();
  const { locationMode, caveId, pointCaveId, newPoint, legacyLabel, pointId } =
    useSelector(state => state.importWizard.context);
  const isLocked = Boolean(caveIdLocked && initialCaveId);
  const needsLock =
    isLocked &&
    (caveId !== initialCaveId ||
      pointCaveId !== initialCaveId ||
      newPoint.caveId !== initialCaveId);
  useEffect(() => {
    if (needsLock)
      dispatch({
        type: SET_CONTEXT,
        context: {
          caveId: initialCaveId,
          pointCaveId: initialCaveId,
          newPoint: { ...newPoint, caveId: initialCaveId },
          selectedPoint: null
        }
      });
  }, [dispatch, needsLock, initialCaveId, newPoint]);
  const existing = locationMode === 'existingPoint';
  const caveOnly = locationMode === 'caveOnly';
  const activeCaveId = existing ? pointCaveId : caveId;
  const { data: cave } = useCave(
    locationMode === 'newPoint' ? null : activeCaveId
  );
  const selection = useMemo(
    () =>
      activeCaveId
        ? {
            id: activeCaveId,
            name: cave?.name || cave?.entrances?.[0]?.name || `#${activeCaveId}`
          }
        : null,
    [cave, activeCaveId]
  );
  if (needsLock) return null;
  const handleCave = value => {
    const id = value?.id ? Number(value.id) : null;
    dispatch({
      type: SET_CONTEXT,
      context: existing
        ? { pointCaveId: id, pointId: null, selectedPoint: null }
        : { caveId: id }
    });
  };
  return (
    <>
      <RadioGroup
        row
        aria-labelledby="location-mode"
        value={locationMode}
        onChange={event =>
          dispatch({
            type: SET_CONTEXT,
            context: { locationMode: event.target.value }
          })
        }
        data-testid="location-mode-radio">
        {['existingPoint', 'newPoint', 'caveOnly'].map(mode => (
          <FormControlLabel
            key={mode}
            value={mode}
            control={<Radio size="small" />}
            label={formatMessage({
              id: `ImportObservationsWizard.ContextStep.locationMode.${mode}`
            })}
          />
        ))}
      </RadioGroup>
      {legacyLabel && !caveOnly && (
        <Alert severity="info" sx={{ overflowWrap: 'anywhere' }}>
          {formatMessage(
            { id: 'ImportObservationsWizard.ContextStep.legacyPoint' },
            { label: legacyLabel }
          )}
        </Alert>
      )}
      {existing && (
        <ObservationPointSelect
          form={form}
          caveName={cave?.name || cave?.entrances?.[0]?.name}
        />
      )}
      {caveOnly && (
        <Controller
          control={form.control}
          name="caveId"
          rules={{
            required: formatMessage({
              id: 'ImportObservationsWizard.ContextStep.caveRequired'
            })
          }}
          render={({ field, fieldState }) => (
            <Box>
              <CaveAutoCompleteSearch
                value={selection}
                name={field.name}
                onSelection={value => {
                  field.onChange(value?.id ?? null);
                  handleCave(value);
                }}
                inputRef={field.ref}
                onBlur={field.onBlur}
                error={Boolean(fieldState.error)}
                helperText={fieldState.error?.message}
                required
                disabled={isLocked}
              />
            </Box>
          )}
        />
      )}
      {existing && !pointId && (
        <Box>
          <CaveAutoCompleteSearch
            value={selection}
            onSelection={handleCave}
            label={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.filterCave'
            })}
            disabled={isLocked}
          />
        </Box>
      )}
      {locationMode === 'newPoint' && (
        <NewPoint form={form} caveIdLocked={isLocked} />
      )}
    </>
  );
};
ObservationLocation.propTypes = {
  form: formType,
  initialCaveId: PropTypes.number,
  caveIdLocked: PropTypes.bool
};
export default ObservationLocation;
