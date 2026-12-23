import { useForm } from 'react-hook-form';
import { useIntl } from 'react-intl';
import PointNameInput from '@/components/appli/EntitiesForm/Point/PointNameInput';
import InputText from '@/components/appli/EntitiesForm/utils/InputText';
import { targetParams } from '@/components/appli/Point/association';
import { useCreatePoint, useUpdatePoint } from '@/hooks';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import pointType from '@/types/point.type';
import DrawingPointDialog, {
  drawingFormProps,
  useDrawingTarget
} from './DrawingPointDialog';

const DrawingPointForm = ({
  fileId,
  point,
  position,
  associations,
  canSave,
  onSaveStart,
  onClose,
  onSaved
}) => {
  const { formatMessage: t } = useIntl();
  const { target, selector } = useDrawingTarget(associations);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: {
      label: point?.label ?? '',
      description: point?.description ?? ''
    }
  });
  const create = useCreatePoint();
  const update = useUpdatePoint();
  const mutation = point ? update : create;
  const busy = isSubmitting || mutation.isPending;
  const disabled = !canSave || (!point && !target);
  const save = ({ label, description }) => {
    if (busy || disabled) return;
    onSaveStart();
    const fields = {
      label: label.trim(),
      description: description.trim() || null
    };
    if (point) {
      update.mutate(
        { id: point.id, ...fields },
        { onSuccess: () => onSaved(point.id) }
      );
    } else {
      create.mutate(
        {
          ...fields,
          ...targetParams(target),
          underground: true,
          initialPosition: { fileId, pageNumber: 1, ...position }
        },
        { onSuccess: created => onSaved(created.id) }
      );
    }
  };

  return (
    <DrawingPointDialog
      title={t({ id: point ? 'Edit' : 'drawing.newPoint' })}
      onClose={onClose}
      busy={busy}
      disabled={disabled}
      onSubmit={handleSubmit(save)}
      error={mutation.error}>
      {!point && selector}
      <PointNameInput
        autoFocus
        control={control}
        isError={Boolean(errors.label)}
      />
      <InputText
        control={control}
        formKey="description"
        labelName="Description"
        minRows={3}
        isError={Boolean(errors.description)}
        maxLength={TEXT_LENGTH_LIMITS.POINT_DESCRIPTION}
      />
    </DrawingPointDialog>
  );
};
DrawingPointForm.propTypes = { ...drawingFormProps, point: pointType };
export default DrawingPointForm;
