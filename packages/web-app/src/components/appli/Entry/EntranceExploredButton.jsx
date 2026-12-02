import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { CircularProgress } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import ReplayIcon from '@mui/icons-material/Replay';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { createRetryAction } from '@/components/common/snackbarActions';
import { useExplored } from '@/hooks/useExplored';
import { useNotification } from '@/hooks/useNotification';

const EntranceExploredButton = ({ entranceId, userId }) => {
  const { formatMessage } = useIntl();
  const { onSuccess, onClose } = useNotification();
  const {
    isExplored,
    isExploredLoading,
    isProfileError,
    retryProfile,
    updateExplored
  } = useExplored({ entranceId, userId });
  const undoKey = `entrance-explored-${userId}-${entranceId}`;

  const toggleExplored = async () => {
    if (isProfileError) {
      await retryProfile();
      return;
    }

    onClose(undoKey);
    try {
      const updated = await updateExplored(!isExplored);
      if (!updated) return;
    } catch {
      // Mutation errors are reported by the query client.
      return;
    }

    if (isExplored) {
      onSuccess(formatMessage({ id: 'entrance.removedFromExplored' }), {
        key: undoKey,
        autoHideDuration: 6000,
        action: createRetryAction({
          onRetry: () => updateExplored(true),
          labelId: 'Undo',
          onClose
        })
      });
    } else {
      onSuccess(
        formatMessage({ id: 'Entrance added to your explored entrances.' })
      );
    }
  };

  let label = formatMessage({ id: 'entrance.markAsExplored' });
  let tooltip = formatMessage({ id: 'Add to my explored entrances' });
  let icon = <CheckCircleOutlinedIcon />;
  if (isExplored) {
    label = formatMessage({ id: 'entrance.explored' });
    tooltip = formatMessage({ id: 'Remove from my explored entrances' });
    icon = <CheckCircleIcon />;
  } else if (isProfileError) {
    label = formatMessage({ id: 'Retry' });
    tooltip = formatMessage({ id: 'genericError' });
    icon = <ReplayIcon />;
  } else if (isExplored === null) {
    label = formatMessage({ id: 'Loading ...' });
    tooltip = label;
  }
  const isBusy = isExploredLoading || (isExplored === null && !isProfileError);

  return (
    <SectionCreateButton
      showLabelOnMobile
      color={isExplored ? 'success' : 'primary'}
      variant={isExplored ? 'contained' : 'outlined'}
      label={label}
      tooltip={tooltip}
      icon={isBusy ? <CircularProgress size={18} color="inherit" /> : icon}
      onToggle={toggleExplored}
      disabled={isBusy}
      testId="entrance-explored"
    />
  );
};

EntranceExploredButton.propTypes = {
  entranceId: PropTypes.number.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired
};

export default EntranceExploredButton;
