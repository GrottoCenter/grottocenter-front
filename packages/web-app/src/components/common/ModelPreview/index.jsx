import { useCallback, useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  Box,
  Button,
  IconButton,
  Portal,
  Tooltip,
  Typography
} from '@mui/material';
import { alpha, styled } from '@mui/material/styles';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import CloseIcon from '@mui/icons-material/Close';
import HdIcon from '@mui/icons-material/Hd';
import SdIcon from '@mui/icons-material/Sd';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';

import {
  OverlayButton,
  PreviewControls as Controls,
  PreviewControlButton as ControlButton
} from '@/components/common/MediaPreviewControls';

const Frame = styled('div')(({ theme }) => ({
  '--model-background': theme.palette.grey[100],
  '--model-overlay-start': alpha(theme.palette.common.white, 0.25),
  '--model-overlay-end': alpha(theme.palette.common.white, 0.56),
  position: 'relative',
  containerType: 'inline-size',
  width: '100%',
  height: 360,
  background: 'var(--model-background)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  overflow: 'hidden',
  [theme.breakpoints.up('sm')]: { height: 480 },
  [theme.breakpoints.up('md')]: { height: 600 },
  '&[data-lightbox="true"]': { height: '100%', border: 0, borderRadius: 0 },
  '&[data-background="dark"]': {
    '--model-background': theme.palette.grey[900],
    '--model-overlay-start': alpha(theme.palette.grey[900], 0.25),
    '--model-overlay-end': alpha(theme.palette.grey[900], 0.56),
    color: theme.palette.common.white
  },
  '&:fullscreen': { width: '100%', height: '100dvh', border: 0 }
}));

// Emotion's HTML prop filter otherwise drops camera-controls and the other
// custom attributes, leaving the web component's camera controls disabled.
const Viewer = styled('model-viewer', {
  shouldForwardProp: prop => !['theme', 'sx', 'as', 'ownerState'].includes(prop)
})({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block'
});

const Centered = styled('div')(({ theme }) => ({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  textAlign: 'center',
  background:
    'linear-gradient(135deg, var(--model-overlay-start), var(--model-overlay-end))'
}));

// Remember the successful preview URL for gallery navigation while allowing
// model-viewer to release its decoded assets as soon as the viewer closes.
let lastLoadedPreview = null;

const ModelPreviewSession = ({
  src,
  originalSrc,
  title,
  poster,
  onActivate,
  isLightbox,
  autoStart,
  actionsContainer
}) => {
  const { formatMessage } = useIntl();
  const warningId = useId();
  const frameRef = useRef(null);
  const viewerRef = useRef(null);
  const activeAttempt = useRef(null);
  const [initialPreview] = useState(() => {
    if (!isLightbox || !src) return null;
    if (lastLoadedPreview?.source === src) return lastLoadedPreview;
    return autoStart ? { source: src } : null;
  });
  const successfulPreviewUrl = useRef(initialPreview?.url);
  const shouldStartInitialPreview = useRef(!!initialPreview);
  const [status, setStatus] = useState(initialPreview ? 'loading' : 'idle');
  const [viewerAttempt, setViewerAttempt] = useState(null);
  const [failure, setFailure] = useState(null);
  const [progress, setProgress] = useState(null);
  const [hasFullscreenError, setHasFullscreenError] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDarkBackground, setIsDarkBackground] = useState(false);
  const [failedPoster, setFailedPoster] = useState(null);
  const isLoaded = status === 'ready';
  const isLoading = status === 'loading';
  const contextLostSource = failure?.contextLost ? failure.source : null;
  const primarySource = src || originalSrc;
  const canStart = primarySource && contextLostSource !== primarySource;
  const isOriginalOnly = !src && !!originalSrc;
  const isOriginalActive =
    !!viewerAttempt && viewerAttempt.source === originalSrc;
  const showQualityControl =
    isLoaded && src && originalSrc && src !== originalSrc;
  const showFullscreenControl =
    !isLightbox && document.fullscreenEnabled && !hasFullscreenError;
  const qualityLabel = formatMessage({
    id: isOriginalActive ? 'Preview' : 'modelPreview.viewOriginal'
  });
  const QualityIcon = isOriginalActive ? SdIcon : HdIcon;
  const QualityButton = isLightbox ? OverlayButton : IconButton;
  const originalWarning = formatMessage({ id: 'modelPreview.originalWarning' });
  const previewLabel = formatMessage({ id: 'View in 3D' });
  const closeLabel = formatMessage({ id: 'Close' });

  const releaseAttempt = useCallback(() => {
    const attempt = activeAttempt.current;
    activeAttempt.current = null;
    attempt?.release?.();
  }, []);

  const endSession = useCallback(() => {
    releaseAttempt();
    if (frameRef.current && document.fullscreenElement === frameRef.current) {
      document.exitFullscreen().catch(() => {});
    }
  }, [releaseAttempt]);

  useEffect(() => endSession, [endSession]);

  useEffect(() => {
    const handleFullscreenChange = () =>
      setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleClose = useCallback(() => {
    shouldStartInitialPreview.current = false;
    endSession();
    setViewerAttempt(null);
    setFailure(null);
    setStatus('idle');
  }, [endSession]);

  const failAttempt = useCallback(
    (attempt, contextLost = false) => {
      if (activeAttempt.current !== attempt) return;
      if (lastLoadedPreview?.source === attempt.source)
        lastLoadedPreview = null;
      endSession();
      setViewerAttempt(null);
      setFailure({ source: attempt.source, contextLost });
      setStatus('error');
    },
    [endSession]
  );

  const startAttempt = useCallback(
    async (source, { previousUrl, shouldRetry } = {}) => {
      releaseAttempt();
      const attempt = { source };
      activeAttempt.current = attempt;
      attempt.release = onActivate?.(handleClose);
      setViewerAttempt(null);
      setStatus('loading');
      setProgress(null);
      if (lastLoadedPreview?.source !== source) lastLoadedPreview = null;
      try {
        // Register the web component only after the user requests a preview.
        const { ModelViewerElement } = await import('./modelViewer');
        if (activeAttempt.current !== attempt) return;
        // Keep assets for mounted viewers only. Even one unused scan can be large.
        ModelViewerElement.modelCacheSize = 0;
        const url = new URL(previousUrl ?? source, window.location.href);
        // A manual retry must bypass the library's cache of failed loads.
        if (shouldRetry) {
          url.searchParams.set('modelPreviewRetry', String(Date.now()));
        }
        attempt.url = url.href;
        setViewerAttempt(attempt);
      } catch (_error) {
        failAttempt(attempt);
      }
    },
    [failAttempt, handleClose, onActivate, releaseAttempt]
  );

  const handleStart = source =>
    startAttempt(source, {
      previousUrl: source === src ? successfulPreviewUrl.current : undefined,
      shouldRetry: failure?.source === source
    });

  useEffect(() => {
    if (!initialPreview) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (!active || !shouldStartInitialPreview.current) return;
      shouldStartInitialPreview.current = false;
      startAttempt(initialPreview.source, { previousUrl: initialPreview.url });
    });
    return () => {
      active = false;
    };
  }, [initialPreview, startAttempt]);

  useEffect(() => {
    if (!viewerAttempt || activeAttempt.current !== viewerAttempt) {
      return undefined;
    }
    const viewer = viewerRef.current;
    let hasLoaded = false;
    const isCurrent = () => activeAttempt.current === viewerAttempt;
    const handleLoad = () => {
      if (!isCurrent() || hasLoaded) return;
      hasLoaded = true;
      if (viewerAttempt.source === src) {
        successfulPreviewUrl.current = viewerAttempt.url;
        lastLoadedPreview = { source: src, url: viewerAttempt.url };
      }
      setFailure(null);
      setStatus('ready');
    };
    const handleError = event =>
      failAttempt(viewerAttempt, event.detail?.type === 'webglcontextlost');
    const handleProgress = event => {
      if (isCurrent() && !hasLoaded) {
        setProgress(Math.round(event.detail.totalProgress * 100));
      }
    };
    viewer.addEventListener('load', handleLoad);
    viewer.addEventListener('error', handleError);
    viewer.addEventListener('progress', handleProgress);
    // Subscribe before setting src: a cached model can finish immediately.
    viewer.src = viewerAttempt.url;
    return () => {
      viewer.removeEventListener('load', handleLoad);
      viewer.removeEventListener('error', handleError);
      viewer.removeEventListener('progress', handleProgress);
      viewer.src = null;
      viewer.removeAttribute('src');
    };
  }, [viewerAttempt, failAttempt, src]);

  const handleReset = useCallback(async () => {
    const viewer = viewerRef.current;
    const attempt = activeAttempt.current;
    if (!viewer || !attempt) return;
    viewer.cameraOrbit = '0deg 75deg auto';
    viewer.cameraTarget = 'auto auto auto';
    viewer.fieldOfView = 'auto';
    await viewer.updateComplete;
    if (activeAttempt.current === attempt) {
      viewer.jumpCameraToGoal();
    }
  }, []);

  const handleZoom = delta => {
    if (activeAttempt.current) viewerRef.current?.zoom(delta);
  };

  const handleFullscreen = async () => {
    const frame = frameRef.current;
    if (!frame || !activeAttempt.current) return;
    try {
      if (document.fullscreenElement === frame) {
        await document.exitFullscreen();
      } else {
        await frame.requestFullscreen();
        if (!activeAttempt.current && document.fullscreenElement === frame) {
          await document.exitFullscreen();
        }
      }
    } catch (_error) {
      if (activeAttempt.current) setHasFullscreenError(true);
    }
  };

  const qualityControl = showQualityControl && (
    <Tooltip
      title={isOriginalActive ? qualityLabel : originalWarning}
      placement={isLightbox ? 'bottom' : 'top'}
      slotProps={{ popper: { disablePortal: !isLightbox } }}
      describeChild
      enterTouchDelay={500}>
      <Box component="span" sx={{ display: 'inline-flex' }}>
        <QualityButton
          aria-label={qualityLabel}
          aria-describedby={isOriginalActive ? undefined : warningId}
          data-testid="model-preview-original"
          onClick={() => handleStart(isOriginalActive ? src : originalSrc)}>
          <QualityIcon
            fontSize="large"
            sx={isLightbox ? undefined : { width: 1, height: 1 }}
          />
        </QualityButton>
        <Box component="span" id={warningId} sx={VISUALLY_HIDDEN}>
          {originalWarning}
        </Box>
      </Box>
    </Tooltip>
  );
  const canClose = isLoading || isLoaded;

  return (
    <Box
      data-testid="model-preview"
      data-status={status}
      sx={isLightbox ? { height: '100%' } : undefined}>
      <Frame
        ref={frameRef}
        data-lightbox={isLightbox}
        aria-busy={isLoading}
        data-background={isDarkBackground ? 'dark' : 'light'}
        data-testid="model-preview-frame">
        {!isLoaded && poster && failedPoster !== poster && (
          <Box
            component="img"
            src={poster}
            alt=""
            loading="lazy"
            onError={() => setFailedPoster(poster)}
            data-testid="model-preview-poster"
            sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        )}
        {viewerAttempt && (
          <Viewer
            key={viewerAttempt.url}
            ref={viewerRef}
            data-testid="model-viewer"
            alt={title}
            camera-controls=""
            camera-orbit="0deg 75deg auto"
            touch-action={isLightbox ? 'none' : 'pan-y'}
            interaction-prompt="none"
            loading="eager">
            {/* The centered overlay above the canvas owns loading feedback. */}
            <span slot="progress-bar" />
          </Viewer>
        )}
        {!isLoaded && (isLoading || status === 'error' || canStart) && (
          <Centered
            data-testid="model-preview-overlay"
            sx={
              isLoading
                ? {
                    background: theme =>
                      alpha(
                        isDarkBackground
                          ? theme.palette.grey[900]
                          : theme.palette.common.white,
                        0.8
                      )
                  }
                : undefined
            }>
            {isLoading ? (
              <LoadingIndicator progress={progress} />
            ) : (
              <>
                {status === 'error' && (
                  <Typography variant="body2" role="alert">
                    {failure?.contextLost
                      ? formatMessage({ id: 'modelPreview.contextLost' })
                      : formatMessage({
                          id: 'Unable to display this 3D model.'
                        })}
                  </Typography>
                )}
                {canStart && (
                  <Button
                    variant="contained"
                    startIcon={<ViewInArIcon />}
                    data-testid="model-preview-start"
                    aria-describedby={isOriginalOnly ? warningId : undefined}
                    sx={{
                      width: 'fit-content',
                      borderRadius: 8,
                      px: 3,
                      py: 1.5,
                      textTransform: 'none',
                      boxShadow: 4
                    }}
                    onClick={() => handleStart(primarySource)}>
                    {failure?.source === primarySource
                      ? formatMessage({ id: 'Retry' })
                      : previewLabel}
                  </Button>
                )}
                {canStart && isOriginalOnly && (
                  <Typography id={warningId} variant="body2">
                    {originalWarning}
                  </Typography>
                )}
              </>
            )}
          </Centered>
        )}
        {!isLightbox && canClose && (
          <Tooltip title={closeLabel} enterTouchDelay={500}>
            <OverlayButton
              aria-label={closeLabel}
              data-testid="model-preview-close"
              onClick={handleClose}
              sx={theme => ({
                position: 'absolute',
                top: theme.spacing(2),
                right: theme.spacing(2)
              })}>
              <CloseIcon />
            </OverlayButton>
          </Tooltip>
        )}
        {isLoaded && (
          <Controls
            role="group"
            aria-label={title}
            sx={
              // Six 44px targets plus gaps and padding take 292px. Keep
              // the touch targets intact when the frame has little room.
              showQualityControl && showFullscreenControl
                ? { '@container (width < 308px)': { gap: 0 } }
                : undefined
            }
            data-testid="model-preview-controls">
            <ControlButton
              label={formatMessage({ id: 'Zoom in' })}
              testId="model-preview-zoom-in"
              onClick={() => handleZoom(3)}>
              <ZoomInIcon />
            </ControlButton>
            <ControlButton
              label={formatMessage({ id: 'Zoom out' })}
              testId="model-preview-zoom-out"
              onClick={() => handleZoom(-3)}>
              <ZoomOutIcon />
            </ControlButton>
            <ControlButton
              label={formatMessage({ id: 'Reset' })}
              testId="model-preview-reset"
              onClick={handleReset}>
              <CenterFocusStrongIcon />
            </ControlButton>
            {!isLightbox && qualityControl}
            <ControlButton
              label={formatMessage({
                id: isDarkBackground ? 'Light background' : 'Dark background'
              })}
              testId="model-preview-background"
              onClick={() => setIsDarkBackground(current => !current)}>
              {isDarkBackground ? <LightModeIcon /> : <DarkModeIcon />}
            </ControlButton>
            {showFullscreenControl && (
              <ControlButton
                label={formatMessage({
                  id: isFullscreen ? 'Exit full screen' : 'Full screen'
                })}
                testId="model-preview-fullscreen"
                onClick={handleFullscreen}>
                {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
              </ControlButton>
            )}
          </Controls>
        )}
      </Frame>
      {isLightbox && actionsContainer && (
        <Portal container={actionsContainer}>{qualityControl}</Portal>
      )}
    </Box>
  );
};

const modelPreviewPropTypes = {
  src: PropTypes.string,
  originalSrc: PropTypes.string,
  title: PropTypes.string.isRequired,
  poster: PropTypes.string,
  onActivate: PropTypes.func,
  isLightbox: PropTypes.bool,
  autoStart: PropTypes.bool,
  actionsContainer: PropTypes.instanceOf(Element)
};

ModelPreviewSession.propTypes = modelPreviewPropTypes;

// A different file starts a fresh session: never show an old model or retain
// its loading/error/background state when API data replaces the source URL.
const ModelPreview = ({
  src,
  originalSrc,
  title,
  poster = null,
  onActivate,
  isLightbox = false,
  autoStart = false,
  actionsContainer = null
}) => (
  <ModelPreviewSession
    key={JSON.stringify([src, originalSrc])}
    src={src}
    originalSrc={originalSrc}
    title={title}
    poster={poster}
    onActivate={onActivate}
    isLightbox={isLightbox}
    autoStart={autoStart}
    actionsContainer={actionsContainer}
  />
);

ModelPreview.propTypes = modelPreviewPropTypes;

export default ModelPreview;
