import { useEffect } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { Alert, Box, FormControlLabel, Radio, RadioGroup } from '@mui/material';
import { SET_CONTEXT } from '@/actions/Observations/importWizard';
import { sameTarget } from '@/components/appli/Point/association';
import { associationType } from '@/types/point.type';
import CaveAutoCompleteSearch from '@/components/common/AutoCompleteSearch/CaveAutoCompleteSearch';
import { pointFormValues } from '@/components/appli/EntitiesForm/Point/pointValues';
import PointFields from '@/components/appli/EntitiesForm/Point/PointFields';
import ObservationPointSelect from './ObservationPointSelect';

const formType = PropTypes.shape({
  control: PropTypes.shape({ register: PropTypes.func.isRequired }).isRequired,
  setValue: PropTypes.func.isRequired
}).isRequired;

const NewPoint = ({ lockedTarget, form: { control, setValue } }) => {
  const dispatch = useDispatch();
  const draft = useSelector(state => state.importWizard.context.newPoint);
  const values = useWatch({
    control,
    compute: pointFormValues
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
      lockedTarget={lockedTarget}
      requireClassification
      includeUndergroundCoordinates={includeUndergroundCoordinates}
    />
  );
};
NewPoint.propTypes = { form: formType, lockedTarget: associationType };

const ObservationLocation = ({ lockedTarget, form }) => {
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();
  const { locationMode, association, newPoint, legacyLabel, pointId } =
    useSelector(state => state.importWizard.context);
  const existing = locationMode === 'existingPoint';
  const caveOnly = locationMode === 'caveOnly';
  const needsLock =
    lockedTarget &&
    (!sameTarget(association, lockedTarget) ||
      !sameTarget(newPoint.association, lockedTarget));
  useEffect(() => {
    if (needsLock)
      dispatch({
        type: SET_CONTEXT,
        context: {
          association: lockedTarget,
          newPoint: { ...newPoint, association: lockedTarget },
          selectedPoint: null
        }
      });
  }, [dispatch, needsLock, lockedTarget, newPoint]);
  if (needsLock) return null;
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
      {existing && <ObservationPointSelect form={form} />}
      {(caveOnly || (existing && !pointId)) && (
        <Controller
          control={form.control}
          name="locationTarget"
          rules={{
            validate: value =>
              !caveOnly ||
              Boolean(value?.id) ||
              formatMessage({
                id: 'ImportObservationsWizard.ContextStep.caveRequired'
              })
          }}
          render={({ field, fieldState }) => (
            <Box>
              <CaveAutoCompleteSearch
                pointTarget
                value={field.value}
                name={field.name}
                label={
                  existing
                    ? formatMessage({
                        id: 'ImportObservationsWizard.ContextStep.filterCave'
                      })
                    : undefined
                }
                onSelection={value => {
                  field.onChange(value);
                  dispatch({
                    type: SET_CONTEXT,
                    context: { association: value }
                  });
                }}
                inputRef={field.ref}
                onBlur={field.onBlur}
                error={Boolean(fieldState.error)}
                helperText={fieldState.error?.message}
                required={caveOnly}
                disabled={Boolean(lockedTarget)}
              />
            </Box>
          )}
        />
      )}
      {locationMode === 'newPoint' && (
        <NewPoint form={form} lockedTarget={lockedTarget} />
      )}
    </>
  );
};
ObservationLocation.propTypes = {
  form: formType,
  lockedTarget: associationType
};
export default ObservationLocation;
