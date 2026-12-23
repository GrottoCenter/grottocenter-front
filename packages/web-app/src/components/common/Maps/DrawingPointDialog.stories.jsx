import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useIntl } from 'react-intl';
import { Button } from '@mui/material';
import PointNameInput from '@/components/appli/EntitiesForm/Point/PointNameInput';
import DrawingPointDialog from './DrawingPointDialog';

const Example = () => {
  const { formatMessage } = useIntl();
  const [open, setOpen] = useState(true);
  const {
    control,
    handleSubmit,
    formState: { errors }
  } = useForm({ mode: 'onTouched', defaultValues: { label: '' } });
  const title = formatMessage({ id: 'drawing.newPoint' });
  const close = () => setOpen(false);
  return open ? (
    <DrawingPointDialog
      title={title}
      onClose={close}
      onSubmit={handleSubmit(close)}>
      <PointNameInput
        autoFocus
        control={control}
        isError={Boolean(errors.label)}
      />
    </DrawingPointDialog>
  ) : (
    <Button onClick={() => setOpen(true)}>{title}</Button>
  );
};

const meta = {
  title: 'Forms/DrawingPointDialog',
  component: DrawingPointDialog,
  subcomponents: { PointNameInput }
};
export default meta;

export const NameValidation = { render: () => <Example /> };
