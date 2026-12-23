import PropTypes from 'prop-types';
import { Box, Button, Divider, IconButton, Tooltip } from '@mui/material';
import ZoomIn from '@mui/icons-material/ZoomIn';
import ZoomOut from '@mui/icons-material/ZoomOut';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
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

export const PreviewActionButton = styled(Button)(({ theme }) => ({
  ...overlaySurface(theme),
  ...overlayInteraction,
  border: '1px solid rgba(255, 255, 255, 0.45)',
  borderRadius: theme.spacing(4),
  padding: theme.spacing(1.5, 3),
  textTransform: 'none',
  '&:focus-visible': { outline: '2px solid currentColor', outlineOffset: 2 }
}));

export const PreviewActions = ({
  onDownload,
  onClose,
  downloadLabel,
  children
}) => {
  const { formatMessage } = useIntl();
  const download = formatMessage({ id: 'Download' });
  const close = formatMessage({ id: 'Close' });
  return (
    <>
      <Tooltip
        title={downloadLabel || download}
        slotProps={{ popper: { disablePortal: true } }}>
        <OverlayButton aria-label={download} onClick={onDownload}>
          <Download />
        </OverlayButton>
      </Tooltip>
      {children}
      <Tooltip title={close} slotProps={{ popper: { disablePortal: true } }}>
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
  downloadLabel: PropTypes.string,
  children: PropTypes.node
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

// Stack the controls and caption over the scene so toggling the caption
// never resizes the canvas or intercepts gestures outside the controls.
export const InteractivePreviewControls = ({
  label,
  testId,
  isReady,
  onZoomIn,
  onZoomOut,
  onReset,
  children,
  footer
}) => {
  const { formatMessage } = useIntl();
  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        pointerEvents: 'none'
      }}>
      {isReady && (
        <PreviewControls
          role="group"
          aria-label={label}
          data-testid={`${testId}-controls`}
          sx={{
            position: 'static',
            transform: 'none',
            flexShrink: 0,
            pointerEvents: 'auto',
            mb: 2,
            maxWidth: theme => `calc(100% - ${theme.spacing(2)})`,
            flexWrap: 'wrap',
            justifyContent: 'center'
          }}>
          <PreviewControlButton
            label={formatMessage({ id: 'Zoom in' })}
            testId={`${testId}-zoom-in`}
            onClick={onZoomIn}>
            <ZoomIn />
          </PreviewControlButton>
          <PreviewControlButton
            label={formatMessage({ id: 'Zoom out' })}
            testId={`${testId}-zoom-out`}
            onClick={onZoomOut}>
            <ZoomOut />
          </PreviewControlButton>
          <PreviewControlButton
            label={formatMessage({ id: 'Reset' })}
            testId={`${testId}-reset`}
            onClick={onReset}>
            <CenterFocusStrong />
          </PreviewControlButton>
          {children}
        </PreviewControls>
      )}
      {footer}
    </Box>
  );
};

InteractivePreviewControls.propTypes = {
  label: PropTypes.string.isRequired,
  testId: PropTypes.string.isRequired,
  isReady: PropTypes.bool.isRequired,
  onZoomIn: PropTypes.func.isRequired,
  onZoomOut: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
  children: PropTypes.node,
  footer: PropTypes.node
};
