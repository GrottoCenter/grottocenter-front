import { useCallback, useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha, styled } from '@mui/material/styles';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import Refresh from '@mui/icons-material/Refresh';
import HdIcon from '@mui/icons-material/Hd';
import SdIcon from '@mui/icons-material/Sd';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';

import {
  PreviewActionButton,
  InteractivePreviewControls,
  PreviewControlButton as ControlButton
} from '@/components/common/MediaPreviewControls';

const Frame = styled('div')(({ theme }) => ({
  '--model-background': theme.palette.grey[100],
  '--model-overlay-start': alpha(theme.palette.common.white, 0.25),
  '--model-overlay-end': alpha(theme.palette.common.white, 0.56),
  position: 'relative',
  width: '100%',
  height: '100%',
  background: 'var(--model-background)',
  overflow: 'hidden',
  '&[data-background="dark"]': {
    '--model-background': theme.palette.grey[900],
    '--model-overlay-start': alpha(theme.palette.grey[900], 0.25),
    '--model-overlay-end': alpha(theme.palette.grey[900], 0.56),
    color: theme.palette.common.white
  }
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

const ModelPreview = ({
  src,
  originalSrc,
  title,
  poster,
  initialPreviewUrl,
  onPreviewChange,
  footer
}) => {
  const { formatMessage } = useIntl();
  const warningId = useId();
  const viewerRef = useRef(null);
  const activeAttempt = useRef(null);
  const [initialUrl] = useState(initialPreviewUrl);
  // Keep the working URL for each quality. A null value marks a failed load.
  const sourceUrls = useRef(new Map());
  const [status, setStatus] = useState(initialUrl ? 'loading' : 'idle');
  const [viewerAttempt, setViewerAttempt] = useState(null);
  const [failure, setFailure] = useState(null);
  const [progress, setProgress] = useState(null);
  const [isDarkBackground, setIsDarkBackground] = useState(false);
  const [failedPoster, setFailedPoster] = useState(null);
  const isLoaded = status === 'ready';
  const isLoading = status === 'loading';
  const contextLostSource = failure?.contextLost ? failure.source : null;
  const primarySource = src || originalSrc;
  const canStart = primarySource && contextLostSource !== primarySource;
  const isRetry = failure?.source === primarySource;
  const isOriginalOnly = !src && !!originalSrc;
  const isOriginalActive =
    !!viewerAttempt && viewerAttempt.source === originalSrc;
  const hasBothQualities = src && originalSrc && src !== originalSrc;
  const canTryOriginal = hasBothQualities && canStart && isRetry;
  const qualityLabel = formatMessage({
    id: isOriginalActive ? 'Preview' : 'modelPreview.viewOriginal'
  });
  const QualityIcon = isOriginalActive ? SdIcon : HdIcon;
  const originalWarning = formatMessage({ id: 'modelPreview.originalWarning' });
  const previewLabel = formatMessage({ id: 'View in 3D' });

  useEffect(
    () => () => {
      activeAttempt.current = null;
    },
    []
  );

  const failAttempt = useCallback(
    (attempt, contextLost = false) => {
      if (activeAttempt.current !== attempt) return;
      activeAttempt.current = null;
      sourceUrls.current.set(attempt.source, null);
      if (attempt.source === src) onPreviewChange?.(null);
      setViewerAttempt(null);
      setFailure({ source: attempt.source, contextLost });
      setStatus('error');
    },
    [src, onPreviewChange]
  );

  const startAttempt = useCallback(
    async (source, defaultUrl = source) => {
      const attempt = { source };
      activeAttempt.current = attempt;
      setViewerAttempt(null);
      setStatus('loading');
      setProgress(null);
      try {
        // Register the web component only after the user requests a preview.
        const { ModelViewerElement } = await import('./modelViewer');
        if (activeAttempt.current !== attempt) return;
        // Keep assets for mounted viewers only. Even one unused scan can be large.
        ModelViewerElement.modelCacheSize = 0;
        const previousUrl = sourceUrls.current.get(source);
        const url = new URL(previousUrl ?? defaultUrl, window.location.href);
        // A manual retry must bypass the library's cache of failed loads.
        if (previousUrl === null) {
          url.searchParams.set('modelPreviewRetry', String(Date.now()));
        }
        attempt.url = url.href;
        setViewerAttempt(attempt);
      } catch (_error) {
        failAttempt(attempt);
      }
    },
    [failAttempt]
  );

  useEffect(() => {
    if (initialUrl) startAttempt(src, initialUrl);
  }, [initialUrl, src, startAttempt]);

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
      sourceUrls.current.set(viewerAttempt.source, viewerAttempt.url);
      if (viewerAttempt.source === src) {
        onPreviewChange?.({ source: src, url: viewerAttempt.url });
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
  }, [viewerAttempt, failAttempt, src, onPreviewChange]);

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

  const qualityControl = isLoaded && hasBothQualities && (
    <Tooltip
      title={isOriginalActive ? qualityLabel : originalWarning}
      slotProps={{ popper: { disablePortal: true } }}
      placement="top"
      describeChild
      enterTouchDelay={500}>
      <Box component="span" sx={{ display: 'inline-flex' }}>
        <IconButton
          aria-label={qualityLabel}
          aria-describedby={isOriginalActive ? undefined : warningId}
          data-testid="model-preview-original"
          onClick={() => startAttempt(isOriginalActive ? src : originalSrc)}>
          <QualityIcon />
        </IconButton>
        <Box component="span" id={warningId} sx={VISUALLY_HIDDEN}>
          {originalWarning}
        </Box>
      </Box>
    </Tooltip>
  );

  return (
    <Box
      data-testid="model-preview"
      data-status={status}
      sx={{ width: '100%', height: '100%' }}>
      <Frame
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
            touch-action="none"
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
                  <PreviewActionButton
                    variant="contained"
                    startIcon={isRetry ? <Refresh /> : <ViewInArIcon />}
                    data-testid="model-preview-start"
                    aria-describedby={isOriginalOnly ? warningId : undefined}
                    onClick={() => startAttempt(primarySource)}>
                    {isRetry ? formatMessage({ id: 'Retry' }) : previewLabel}
                  </PreviewActionButton>
                )}
                {canTryOriginal && (
                  <PreviewActionButton
                    variant="contained"
                    startIcon={<HdIcon />}
                    aria-describedby={warningId}
                    onClick={() => startAttempt(originalSrc)}>
                    {qualityLabel}
                  </PreviewActionButton>
                )}
                {((canStart && isOriginalOnly) || canTryOriginal) && (
                  <Typography id={warningId} variant="body2">
                    {originalWarning}
                  </Typography>
                )}
              </>
            )}
          </Centered>
        )}
        <InteractivePreviewControls
          label={title}
          testId="model-preview"
          isReady={isLoaded}
          onZoomIn={() => handleZoom(3)}
          onZoomOut={() => handleZoom(-3)}
          onReset={handleReset}
          footer={footer}>
          <ControlButton
            label={formatMessage({
              id: isDarkBackground ? 'Light background' : 'Dark background'
            })}
            testId="model-preview-background"
            onClick={() => setIsDarkBackground(current => !current)}>
            {isDarkBackground ? <LightModeIcon /> : <DarkModeIcon />}
          </ControlButton>
          {qualityControl}
        </InteractivePreviewControls>
      </Frame>
    </Box>
  );
};

ModelPreview.propTypes = {
  src: PropTypes.string,
  originalSrc: PropTypes.string,
  title: PropTypes.string.isRequired,
  poster: PropTypes.string,
  initialPreviewUrl: PropTypes.string,
  onPreviewChange: PropTypes.func,
  footer: PropTypes.node
};

export default ModelPreview;
