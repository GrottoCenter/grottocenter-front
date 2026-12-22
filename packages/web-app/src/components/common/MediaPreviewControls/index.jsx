import PropTypes from 'prop-types';
import { Divider, IconButton, Tooltip } from '@mui/material';
import Close from '@mui/icons-material/Close';
import Download from '@mui/icons-material/Download';
import { useIntl } from 'react-intl';
import { styled } from '@mui/material/styles';

export const overlaySurface = theme => ({
  color: theme.palette.common.white,
  backgroundColor: 'rgba(24, 24, 24, 0.92)',
  backdropFilter: 'blur(4px)',
  boxShadow: theme.shadows[2]
});

export const overlayInteraction = {
  '&:hover, &:focus-visible, &:has(:focus-visible)': {
    backgroundColor: 'rgba(55, 55, 55, 0.96)'
  }
};

export const OverlayButton = styled(IconButton)(({ theme }) => ({
  ...overlaySurface(theme),
  ...overlayInteraction,
  width: theme.spacing(6),
  height: theme.spacing(6)
}));

export const PreviewActions = ({ onDownload, onClose, downloadLabel }) => {
  const { formatMessage } = useIntl();
  const download = formatMessage({ id: 'Download' });
  const close = formatMessage({ id: 'Close' });
  return (
    <>
      <Tooltip title={downloadLabel || download}>
        <OverlayButton aria-label={download} onClick={onDownload}>
          <Download />
        </OverlayButton>
      </Tooltip>
      <Tooltip title={close}>
        <OverlayButton aria-label={close} onClick={onClose}>
          <Close />
        </OverlayButton>
      </Tooltip>
    </>
  );
};

PreviewActions.propTypes = {
  onDownload: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  downloadLabel: PropTypes.string
};

export const PreviewControls = styled('div')(({ theme }) => ({
  position: 'absolute',
  bottom: theme.spacing(2),
  left: '50%',
  transform: 'translateX(-50%)',
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  padding: theme.spacing(0.5),
  borderRadius: theme.spacing(4),
  ...overlaySurface(theme),
  '& .MuiIconButton-root': {
    ...overlayInteraction,
    width: 44,
    height: 44,
    color: 'inherit'
  }
}));

export const PreviewControlDivider = () => (
  <Divider
    orientation="vertical"
    variant="middle"
    flexItem
    sx={{ borderColor: 'currentColor', opacity: 0.5 }}
  />
);

export const PreviewControlButton = ({ label, onClick, testId, children }) => (
  <Tooltip
    title={label}
    placement="top"
    enterTouchDelay={500}
    slotProps={{ popper: { disablePortal: true } }}>
    <IconButton aria-label={label} onClick={onClick} data-testid={testId}>
      {children}
    </IconButton>
  </Tooltip>
);

PreviewControlButton.propTypes = {
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  testId: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired
};
