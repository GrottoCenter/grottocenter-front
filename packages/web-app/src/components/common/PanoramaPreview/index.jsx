import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button } from '@mui/material';
import LoadingIndicator from '@/components/common/LoadingIndicator';

import { InteractivePreviewControls } from '@/components/common/MediaPreviewControls';

const PanoramaPreviewSession = ({
  src,
  title,
  previewSrc,
  footer,
  fullscreenControl
}) => {
  const { formatMessage } = useIntl();
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [failedPreview, setFailedPreview] = useState(null);

  useEffect(() => {
    let isDisposed = false;
    let viewer;
    const settle = nextStatus => {
      if (isDisposed) {
        // A pending image can finish after destroy() and install listeners again.
        // Keep these callbacks until it settles so those listeners are released.
        viewer.destroy();
        viewer.off('load');
        viewer.off('error');
      } else {
        setStatus(nextStatus);
      }
    };
    const start = async () => {
      try {
        const { createPanoramaViewer } = await import('./pannellum');
        if (isDisposed) return;
        viewer = createPanoramaViewer(containerRef.current, {
          type: 'equirectangular',
          panorama: src,
          autoLoad: true,
          showControls: false,
          compass: false,
          autoRotate: 0,
          escapeHTML: true,
          hfov: 100,
          strings: { loadingLabel: '' }
        });
        viewerRef.current = viewer;
        viewer.on('load', () => settle('ready'));
        viewer.on('error', () => settle('error'));
      } catch (_error) {
        if (!isDisposed) setStatus('error');
      }
    };
    start();
    return () => {
      isDisposed = true;
      viewerRef.current = null;
      viewer?.destroy();
    };
  }, [src, attempt]);

  return (
    <Box
      data-testid="panorama-preview"
      data-status={status}
      aria-busy={status === 'loading'}
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        '& .pnlm-load-box, & .pnlm-error-msg': { display: 'none !important' }
      }}>
      {status === 'loading' && previewSrc && previewSrc !== failedPreview && (
        <Box
          component="img"
          data-testid="panorama-loading-preview"
          src={previewSrc}
          alt=""
          onError={() => setFailedPreview(previewSrc)}
          sx={{
            position: 'absolute',
            zIndex: 1,
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none'
          }}
        />
      )}
      <Box
        ref={containerRef}
        role="region"
        aria-label={title}
        sx={{ width: '100%', height: '100%', touchAction: 'none' }}
      />
      {status !== 'ready' && (
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 2,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            p: 3,
            bgcolor: 'rgba(0, 0, 0, 0.6)',
            color: 'common.white'
          }}>
          {status === 'loading' ? (
            <LoadingIndicator />
          ) : (
            <>
              <Box role="alert">{formatMessage({ id: 'panorama.error' })}</Box>
              <Button
                color="inherit"
                onClick={() => {
                  setStatus('loading');
                  setAttempt(value => value + 1);
                }}>
                {formatMessage({ id: 'Retry' })}
              </Button>
            </>
          )}
        </Box>
      )}
      <InteractivePreviewControls
        isReady={status === 'ready'}
        label={formatMessage({ id: 'panorama.view' })}
        testId="panorama-preview"
        onZoomIn={() =>
          viewerRef.current.setHfov(viewerRef.current.getHfov() - 10)
        }
        onZoomOut={() =>
          viewerRef.current.setHfov(viewerRef.current.getHfov() + 10)
        }
        onReset={() => viewerRef.current.lookAt(0, 0, 100, false)}
        fullscreenControl={fullscreenControl}
        footer={footer}
      />
    </Box>
  );
};

const panoramaPreviewPropTypes = {
  src: PropTypes.string.isRequired,
  previewSrc: PropTypes.string,
  footer: PropTypes.node,
  fullscreenControl: PropTypes.node,
  title: PropTypes.string.isRequired
};

PanoramaPreviewSession.propTypes = panoramaPreviewPropTypes;

const PanoramaPreview = ({
  src,
  title,
  previewSrc,
  footer,
  fullscreenControl
}) => (
  <PanoramaPreviewSession
    key={src}
    src={src}
    title={title}
    previewSrc={previewSrc}
    footer={footer}
    fullscreenControl={fullscreenControl}
  />
);

PanoramaPreview.propTypes = panoramaPreviewPropTypes;

export default PanoramaPreview;
