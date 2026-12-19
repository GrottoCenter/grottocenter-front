import { useState } from 'react';
import ExpandMore from '@mui/icons-material/ExpandMore';
import PropTypes from 'prop-types';
import { Controller, useFormState, useWatch } from 'react-hook-form';
import { useIntl } from 'react-intl';
import {
  Box,
  Button,
  Collapse,
  FormControl,
  FormLabel,
  FormHelperText,
  RadioGroup,
  Radio,
  Checkbox,
  FormControlLabel
} from '@mui/material';

import CaveAutoCompleteSearch from '@/components/common/AutoCompleteSearch/CaveAutoCompleteSearch';
import CustomIcon from '@/components/common/CustomIcon';
import { PointMarkerIcon } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { useCave } from '@/hooks';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import CoordinateFormSection from '../utils/CoordinateFormSection';
import InputText from '../utils/InputText';
import MarkdownInput from '../utils/MarkdownInput';
import { FormSection, FormSectionLabel } from '../utils/FormContainers';

const PointFields = ({
  control,
  setValue,
  initialCaveId,
  caveIdLocked = false,
  requireClassification = false,
  includeUndergroundCoordinates = false
}) => {
  const { formatMessage } = useIntl();
  const { errors } = useFormState({ control });
  const hasDescription = useWatch({
    control,
    name: 'description',
    compute: Boolean
  });
  const [showDescription, setShowDescription] = useState(hasDescription);
  const descriptionOpen = showDescription || Boolean(errors.description);
  const underground = useWatch({ control, name: 'underground' });
  // #1696 / grottocenter-api#1978: switch both forms to the entrance/network picker together.
  const { data: cave } = useCave(initialCaveId);
  const pointName = (
    <InputText
      control={control}
      formKey="label"
      labelName={
        requireClassification
          ? 'ImportObservationsWizard.ContextStep.pointName'
          : 'Name'
      }
      testId="point-label"
      isRequired
      isError={Boolean(errors.label)}
      maxLength={TEXT_LENGTH_LIMITS.ENTITY_NAME}
      validatorFn={value =>
        Boolean(value?.trim()) || formatMessage({ id: 'Required' })
      }
    />
  );
  const locationFields = (
    <>
      <Controller
        control={control}
        name="underground"
        rules={{
          deps: errors.cave ? 'cave' : undefined,
          validate: value =>
            !requireClassification ||
            typeof value === 'boolean' ||
            formatMessage({
              id: 'ImportObservationsWizard.ContextStep.typeRequired'
            })
        }}
        render={({ field, fieldState }) =>
          requireClassification ? (
            <FormControl
              component="fieldset"
              required
              error={!!fieldState.error}>
              <FormLabel component="legend" id="point-type">
                {formatMessage({
                  id: 'ImportObservationsWizard.ContextStep.pointType'
                })}
              </FormLabel>
              <RadioGroup
                row
                aria-labelledby="point-type"
                aria-required="true"
                aria-invalid={!!fieldState.error}
                aria-describedby={
                  fieldState.error ? 'point-type-error' : undefined
                }
                name={field.name}
                onBlur={event => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    field.onBlur();
                }}
                value={field.value == null ? '' : String(field.value)}
                onChange={event =>
                  field.onChange(event.target.value === 'true')
                }>
                <FormControlLabel
                  value="false"
                  control={<Radio slotProps={{ input: { ref: field.ref } }} />}
                  label={formatMessage({ id: 'points.surface' })}
                />
                <FormControlLabel
                  value="true"
                  control={<Radio />}
                  label={formatMessage({ id: 'points.underground' })}
                />
              </RadioGroup>
              {fieldState.error && (
                <FormHelperText id="point-type-error">
                  {fieldState.error.message}
                </FormHelperText>
              )}
            </FormControl>
          ) : (
            <FormControlLabel
              sx={{ my: 2 }}
              control={
                <Checkbox
                  name={field.name}
                  checked={field.value}
                  onChange={event => field.onChange(event.target.checked)}
                  onBlur={field.onBlur}
                  slotProps={{
                    input: {
                      ref: field.ref,
                      'data-testid': 'point-underground'
                    }
                  }}
                />
              }
              label={
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1
                  }}>
                  <span aria-hidden="true">
                    <CustomIcon type="underground" size={24} />
                  </span>
                  {formatMessage({ id: 'points.underground' })}
                </Box>
              }
            />
          )
        }
      />
      <Controller
        control={control}
        name="cave"
        rules={{
          // Read the submitted classification, not a watched render value.
          validate: (value, formValues) =>
            formValues.underground !== true ||
            Boolean(value?.id) ||
            formatMessage({
              id: requireClassification
                ? 'ImportObservationsWizard.ContextStep.caveRequired'
                : 'Required'
            })
        }}
        render={({ field, fieldState }) => (
          <CaveAutoCompleteSearch
            name={field.name}
            disabled={caveIdLocked}
            value={
              cave && String(field.value?.id) === String(cave.id)
                ? cave
                : field.value
            }
            onSelection={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            required={underground === true}
            error={Boolean(fieldState.error)}
            helperText={fieldState.error?.message}
          />
        )}
      />
    </>
  );
  const description = (
    <MarkdownInput
      control={control}
      setValue={setValue}
      formKey="description"
      labelName="Description"
      testId="point-description-input"
      hasTitle={false}
      isRequired={false}
      maxLength={TEXT_LENGTH_LIMITS.POINT_DESCRIPTION}
    />
  );
  const coordinates = (underground === false ||
    includeUndergroundCoordinates) && (
    <CoordinateFormSection
      control={control}
      formLatitudeKey="latitude"
      formLongitudeKey="longitude"
      markerIcon={<PointMarkerIcon />}
      mapAfterFields={requireClassification}
      mapHeight={requireClassification ? 'min(32svh, 18rem)' : undefined}
      required
      latitudeError={errors.latitude?.message}
      longitudeError={errors.longitude?.message}
    />
  );
  if (requireClassification) {
    return (
      <>
        {pointName}
        <Box>
          <Button
            size="small"
            variant="text"
            aria-expanded={descriptionOpen}
            aria-controls="point-description-panel"
            data-testid="toggle-point-description"
            onClick={() => setShowDescription(open => !open)}
            startIcon={
              <ExpandMore
                sx={{
                  transform: showDescription ? 'rotate(180deg)' : undefined
                }}
              />
            }>
            {formatMessage({
              id: 'ImportObservationsWizard.ContextStep.pointDescription'
            })}
          </Button>
          <Collapse
            id="point-description-panel"
            in={descriptionOpen}
            mountOnEnter>
            {description}
          </Collapse>
        </Box>
        {locationFields}
        {coordinates && <Box>{coordinates}</Box>}
      </>
    );
  }
  return (
    <>
      <FormSection title="Information">
        {pointName}
        <FormSectionLabel label="Description" />
        {description}
        {locationFields}
      </FormSection>
      {coordinates && <FormSection title="Location">{coordinates}</FormSection>}
    </>
  );
};
PointFields.propTypes = {
  control: PropTypes.shape({ register: PropTypes.func.isRequired }).isRequired,
  setValue: PropTypes.func.isRequired,
  initialCaveId: PropTypes.number,
  caveIdLocked: PropTypes.bool,
  requireClassification: PropTypes.bool,
  includeUndergroundCoordinates: PropTypes.bool
};
export default PointFields;
