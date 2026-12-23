import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import { sameTarget, targetParams } from '@/components/appli/Point/association';
import pointType, { associationType } from '@/types/point.type';
import { FormContainer, FormActionRow } from '../utils/FormContainers';
import PointFields from './PointFields';
import { pointFormValues, pointPayload } from './pointValues';

const PointForm = ({
  values,
  lockedTarget,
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
      ...(lockedTarget && { association: lockedTarget }),
      underground: values?.underground ?? false
    }
  });

  const handleValidSubmit = async data => {
    const body = pointPayload(data, Boolean(dirtyFields.description));
    const selected = lockedTarget ?? data.association;
    // A background refresh can change the stored target while the user is
    // editing the label. Only an explicit change may overwrite that target.
    if (
      isNew ||
      (dirtyFields.association && !sameTarget(values?.association, selected))
    ) {
      Object.assign(body, targetParams(selected));
      if (!isNew && !selected && values?.association)
        body[`${values.association.type}Id`] = null;
    }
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
          lockedTarget={lockedTarget}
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
  lockedTarget: associationType,
  isNew: PropTypes.bool.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  error: FormSubmissionError.propTypes.error
};

export default PointForm;
