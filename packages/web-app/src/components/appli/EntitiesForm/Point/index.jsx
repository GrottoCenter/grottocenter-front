import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import idNameType from '@/types/idName.type';
import pointType from '@/types/point.type';
import { FormContainer, FormActionRow } from '../utils/FormContainers';
import PointFields from './PointFields';
import { pointDraft, pointFormValues, pointPayload } from './pointValues';

const PointForm = ({
  values,
  lockedCave,
  isNew,
  onSubmit,
  onCancel,
  error
}) => {
  const {
    control,
    setValue,
    handleSubmit,
    formState: { dirtyFields, isSubmitting }
  } = useForm({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      ...pointFormValues(values),
      ...(lockedCave && { cave: lockedCave }),
      underground: values?.underground ?? false
    }
  });

  const handleValidSubmit = async data => {
    // #1696 / grottocenter-api#1978: delete body.caveId. Send only the
    // selected entranceId or networkId. On PATCH omit both when unchanged,
    // send one explicit null to detach. Keep coordinate handling separate.
    // Update PointForm.test.jsx and points.cy.js payloads, including clears.
    const body = pointPayload(
      pointDraft(lockedCave ? { ...data, cave: lockedCave } : data),
      Boolean(dirtyFields.description)
    );
    // Hidden underground coordinates are never requested or sent. In PATCH,
    // omitting them also preserves legacy coordinates when editing a label.
    try {
      await onSubmit(body);
    } catch {
      // The owning mutation supplies the inline error without losing the form.
    }
  };

  return (
    <FormContainer>
      <form
        onSubmit={handleSubmit(handleValidSubmit)}
        noValidate
        data-testid="point-form">
        <FormSubmissionError error={error} />
        <PointFields
          control={control}
          setValue={setValue}
          initialCaveId={values?.caveId}
          caveIdLocked={Boolean(lockedCave)}
        />
        <FormActionRow
          isNew={isNew}
          isSubmitting={isSubmitting}
          isCancelDisabled={isSubmitting}
          onCancel={onCancel}
          submitTestId="point-submit"
        />
      </form>
    </FormContainer>
  );
};

PointForm.propTypes = {
  values: pointType,
  lockedCave: idNameType,
  isNew: PropTypes.bool.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  error: FormSubmissionError.propTypes.error
};

export default PointForm;
