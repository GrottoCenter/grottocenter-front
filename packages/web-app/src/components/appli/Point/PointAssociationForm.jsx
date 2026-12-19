import { useState } from 'react';
import { Box, Divider, Stack, Typography } from '@mui/material';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import CustomIcon from '@/components/common/CustomIcon';
import { EntityNameWithId } from '@/components/common/EntityId';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import { useOnlineStatus } from '@/hooks';
import PointsSearch from './PointsSearch';

const targets = {
  document: { icon: 'bibliography', label: 'Document' },
  entrance: { icon: 'entrance', label: 'Entrance' },
  network: { icon: 'network', label: 'Network' }
};

const AssociationEntity = ({ icon, label, name, id }) => (
  <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
    <CustomIcon type={icon} size={24} alt="" />
    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Typography variant="caption" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="subtitle1" component="div">
        <EntityNameWithId name={name} id={id} />
      </Typography>
    </Box>
  </Stack>
);

AssociationEntity.propTypes = {
  icon: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  id: PropTypes.number.isRequired
};

const PointAssociationForm = ({
  target,
  onSubmit,
  isPending,
  error,
  onDismiss
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const [point, setPoint] = useState(null);
  const { icon, label } = targets[target.type];

  return (
    <>
      <PointsSearch
        onSelect={setPoint}
        onlyDetached={target.type !== 'document'}
      />
      {point && (
        <ConfirmationDialog
          open
          title={formatMessage({ id: 'Associate to a point' })}
          confirmLabel={formatMessage({ id: 'Associate' })}
          confirmTestId="confirm-point-association"
          onClose={() => {
            setPoint(null);
            onDismiss?.();
          }}
          onConfirm={() => onSubmit(point.id)}
          isBusy={isPending}
          disabled={!isOnline || error?.code === 'points.linkUnavailable'}>
          <Stack spacing={1.5} divider={<Divider />}>
            <AssociationEntity
              icon={icon}
              label={formatMessage({ id: label })}
              name={target.name}
              id={target.id}
            />
            <AssociationEntity
              icon="point"
              label={formatMessage({ id: 'Point' })}
              name={point.label}
              id={point.id}
            />
          </Stack>
          <FormSubmissionError error={error} />
        </ConfirmationDialog>
      )}
    </>
  );
};

PointAssociationForm.propTypes = {
  target: PropTypes.shape({
    type: PropTypes.oneOf(Object.keys(targets)).isRequired,
    name: PropTypes.string.isRequired,
    id: PropTypes.number.isRequired
  }).isRequired,
  error: FormSubmissionError.propTypes.error,
  onDismiss: PropTypes.func,
  onSubmit: PropTypes.func.isRequired,
  isPending: PropTypes.bool.isRequired
};

export default PointAssociationForm;
