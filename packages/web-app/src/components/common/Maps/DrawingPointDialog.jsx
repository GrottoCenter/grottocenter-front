import { useId, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import StandardDialog from '@/components/common/StandardDialog';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import { associationType } from '@/types/point.type';

export const drawingFormProps = {
  canSave: PropTypes.bool.isRequired,
  onSaveStart: PropTypes.func.isRequired,
  fileId: PropTypes.number.isRequired,
  position: PropTypes.shape({
    u: PropTypes.number.isRequired,
    v: PropTypes.number.isRequired
  }),
  associations: PropTypes.arrayOf(associationType).isRequired,
  onSaved: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

const keyOf = item => `${item.type}-${item.id}`;

export const useDrawingTarget = (associations, onChange) => {
  const { formatMessage: t } = useIntl();
  const [selectedKey, setSelectedKey] = useState('');
  const target =
    associations.length === 1
      ? associations[0]
      : associations.find(item => keyOf(item) === selectedKey);
  const targetLabel = item =>
    `${t({ id: item.type === 'entrance' ? 'Entrance' : 'Network' })} · ${
      item.name || `#${item.id}`
    }`;

  let selector = null;
  if (associations.length === 1)
    selector = (
      <Typography color="text.secondary">{targetLabel(target)}</Typography>
    );
  if (associations.length > 1)
    selector = (
      <TextField
        select
        required
        label={t({ id: 'Entrance or network' })}
        value={target ? keyOf(target) : ''}
        onChange={event => {
          setSelectedKey(event.target.value);
          onChange?.();
        }}>
        {associations.map(item => (
          <MenuItem key={keyOf(item)} value={keyOf(item)}>
            {targetLabel(item)}
          </MenuItem>
        ))}
      </TextField>
    );
  return { target, selector };
};

const DrawingPointDialog = ({
  title,
  associate = false,
  onClose,
  busy,
  disabled,
  onSubmit,
  error,
  children
}) => {
  const { formatMessage: t } = useIntl();
  const formId = useId();
  return (
    <StandardDialog
      open
      maxWidth="xs"
      title={title}
      onClose={onClose}
      isBusy={busy}
      actions={
        <>
          <Button variant="outlined" disabled={busy} onClick={onClose}>
            {t({ id: 'Cancel' })}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="contained"
            data-testid="save-drawing-point"
            disabled={disabled || busy}
            loading={busy}>
            {t({ id: associate ? 'Associate' : 'Save' })}
          </Button>
        </>
      }>
      <Stack
        component="form"
        id={formId}
        noValidate
        onSubmit={onSubmit}
        spacing={2}
        sx={{ pt: 1 }}>
        {children}
        <FormSubmissionError error={error} />
      </Stack>
    </StandardDialog>
  );
};
DrawingPointDialog.propTypes = {
  title: PropTypes.string.isRequired,
  associate: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  busy: PropTypes.bool,
  disabled: PropTypes.bool,
  onSubmit: PropTypes.func.isRequired,
  error: FormSubmissionError.propTypes.error,
  children: PropTypes.node.isRequired
};
export default DrawingPointDialog;
