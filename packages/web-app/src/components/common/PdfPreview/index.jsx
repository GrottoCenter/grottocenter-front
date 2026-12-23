import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button, IconButton, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { PictureAsPdf, ZoomIn, ZoomOut } from '@mui/icons-material';
import { useMeasuredWidth } from '@/hooks';
import { hasNativePdfViewer } from '@/utils/pdfViewerSupport';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import AppLink from '../AppLink';
import { usePdfDocument } from './usePdfDocument';
import PdfPageControls from './PdfPageControls';

const FRAME_HEIGHTS = { xs: 320, sm: 480, md: 600 };

// Zoom is a multiple of "fit to container width", so 1 always means the page
// spans the frame whatever the screen. Below that there is nothing to gain —
// the page would just get smaller inside an already small box.
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

// Above 2 the extra bitmap costs memory (×dpr² per page) for a difference no
// one can see. Phones with dpr 3 are exactly the devices with the least room.
const MAX_PIXEL_RATIO = 2;

// Same outline as the `FileRow` entries the other attachments render as, so a
// PDF reads as one more item in the files list rather than a bleeding block of
// grey: 1px divider, 4px radius. `overflow: hidden` is what makes the radius
// visible — without it the square canvas paints over the rounded corners.
const Frame = styled('div')(({ theme }) => ({
  position: 'relative',
  width: '100%',
  height: FRAME_HEIGHTS.xs,
  background: theme.palette.grey[100],
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(0.5),
  overflow: 'hidden',
  [theme.breakpoints.up('sm')]: { height: FRAME_HEIGHTS.sm },
  [theme.breakpoints.up('md')]: { height: FRAME_HEIGHTS.md }
}));

const NativeViewer = styled('object')({
  border: 0,
  width: '100%',
  height: '100%',
  display: 'block'
});

// `touchAction: 'pan-x pan-y'` so a zoomed page can be dragged in both
// directions without the browser claiming the gesture for page scrolling.
const Scroller = styled('div')({
  width: '100%',
  height: '100%',
  overflow: 'auto',
  touchAction: 'pan-x pan-y',
  display: 'flex',
  // `center` creates unreachable negative overflow when the canvas is wider
  // than the frame. Auto margins center it only while it still fits.
  justifyContent: 'flex-start',
  alignItems: 'flex-start'
});

const Centered = styled('div')({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  padding: 16
});

const Toolbar = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(1),
  flexWrap: 'wrap',
  padding: theme.spacing(0.5, 0)
}));

const ControlGroup = styled('div')({
  display: 'flex',
  alignItems: 'center'
});

const PdfFallback = ({ src }) => {
  const { formatMessage } = useIntl();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        p: 2,
        minHeight: 200,
        height: '100%',
        textAlign: 'center'
      }}>
      <Typography variant="body2" color="text.secondary" role="status">
        {formatMessage({ id: 'PDF preview unavailable.' })}
      </Typography>
      <Button
        component={AppLink}
        nativeButton={false}
        href={src}
        variant="contained"
        startIcon={<PictureAsPdf />}
        data-testid="pdf-fallback-open"
        sx={{
          width: 'fit-content',
          borderRadius: 8,
          px: 3,
          py: 1.5,
          textTransform: 'none',
          boxShadow: 4
        }}>
        {formatMessage({ id: 'Open PDF' })}
      </Button>
      <Typography variant="body2" color="text.secondary">
        {formatMessage({ id: 'Opens in a new tab' })}
      </Typography>
    </Box>
  );
};

PdfFallback.propTypes = {
  src: PropTypes.string.isRequired
};

/**
 * PDF.js viewer: renders one page at a time onto a canvas.
 *
 * Used wherever the browser has no native PDF plugin — see `hasNativePdfViewer`.
 * One page at a time rather than a continuous scroll because a scanned
 * cave-survey collection can run to hundreds of pages, and each rendered page
 * is a full-size bitmap held in memory.
 */
const PdfJsViewer = ({ src }) => {
  const { formatMessage } = useIntl();
  const [scrollerRef, frameWidth] = useMeasuredWidth();
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);
  const {
    pdf,
    pageCount,
    pageNumber,
    goToPage,
    hasError: loadFailed
  } = usePdfDocument(src);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [hasError, setHasError] = useState(false);
  useEffect(() => {
    setZoom(MIN_ZOOM);
    setHasError(false);
  }, [src]);

  useEffect(() => {
    if (!pdf || !frameWidth) return undefined;
    let isCancelled = false;

    const render = async () => {
      const page = await pdf.getPage(pageNumber);
      if (isCancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const unscaled = page.getViewport({ scale: 1 });
      const cssScale = (frameWidth / unscaled.width) * zoom;
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        MAX_PIXEL_RATIO
      );
      const viewport = page.getViewport({ scale: cssScale * pixelRatio });

      // The bitmap is sized in device pixels and the element in CSS pixels, so
      // the page stays sharp on a high-density screen.
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / pixelRatio)}px`;
      canvas.style.height = `${Math.floor(viewport.height / pixelRatio)}px`;

      renderTaskRef.current = page.render({ canvas, viewport });
      try {
        await renderTaskRef.current.promise;
      } catch (error) {
        // Expected whenever the effect re-runs mid-render (page turn, zoom,
        // resize): the previous task is cancelled below and rejects here.
        if (error?.name !== 'RenderingCancelledException') setHasError(true);
      }
    };
    render();

    return () => {
      isCancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pdf, pageNumber, zoom, frameWidth]);

  const changeZoom = useCallback(
    offset =>
      setZoom(current =>
        Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, current + offset))
      ),
    []
  );

  if (hasError || loadFailed) {
    return (
      <Frame sx={{ height: 'auto' }}>
        <PdfFallback src={src} />
      </Frame>
    );
  }

  return (
    <Box>
      <Frame>
        <Scroller ref={scrollerRef}>
          <Box
            component="canvas"
            ref={canvasRef}
            role="img"
            aria-label={formatMessage(
              { id: 'Page {current} of {total}' },
              { current: pageNumber, total: pageCount }
            )}
            sx={{
              display: pdf ? 'block' : 'none',
              marginInline: 'auto'
            }}
          />
        </Scroller>
        {!pdf && (
          <Centered>
            <LoadingIndicator />
          </Centered>
        )}
      </Frame>
      {pdf && (
        <Toolbar>
          <ControlGroup sx={{ color: 'text.secondary' }}>
            <PdfPageControls
              pageNumber={pageNumber}
              pageCount={pageCount}
              goToPage={goToPage}
            />
          </ControlGroup>
          <ControlGroup>
            <IconButton
              size="small"
              disabled={zoom <= MIN_ZOOM}
              onClick={() => changeZoom(-ZOOM_STEP)}
              aria-label={formatMessage({ id: 'Zoom out' })}>
              <ZoomOut />
            </IconButton>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary'
              }}>
              {`${Math.round(zoom * 100)}%`}
            </Typography>
            <IconButton
              size="small"
              disabled={zoom >= MAX_ZOOM}
              onClick={() => changeZoom(ZOOM_STEP)}
              aria-label={formatMessage({ id: 'Zoom in' })}>
              <ZoomIn />
            </IconButton>
          </ControlGroup>
        </Toolbar>
      )}
    </Box>
  );
};

PdfJsViewer.propTypes = {
  src: PropTypes.string.isRequired
};

/**
 * Inline PDF preview.
 *
 * Hands the file to the browser's own viewer when there is one — it beats
 * anything we can build (text search, selection, printing, ranged loading) —
 * and falls back to rendering the pages ourselves with PDF.js everywhere else,
 * which in practice means every phone and tablet.
 */
const PdfPreview = ({ src, isExternal = false }) => {
  const { formatMessage } = useIntl();
  // Read once per mount: neither the platform nor the plugin registry changes
  // under a live page, and re-reading it on every render would re-mount the
  // viewer if it ever did.
  const [isNativeViewerUsed] = useState(hasNativePdfViewer);

  // HTTP sources cannot be embedded on our HTTPS site; keep direct access.
  if (isExternal && new URL(src).protocol === 'http:') {
    return (
      <Frame sx={{ height: 'auto' }}>
        <PdfFallback src={src} />
      </Frame>
    );
  }

  if (!isNativeViewerUsed) return <PdfJsViewer src={src} />;

  return (
    <Box>
      {isExternal && (
        <Typography variant="body2" sx={{ mb: 0.5 }}>
          <AppLink href={src}>{formatMessage({ id: 'Open PDF' })}</AppLink>
        </Typography>
      )}
      <Frame>
        <NativeViewer data={src} type="application/pdf">
          {!isExternal && <PdfFallback src={src} />}
        </NativeViewer>
      </Frame>
    </Box>
  );
};

PdfPreview.propTypes = {
  src: PropTypes.string.isRequired,
  isExternal: PropTypes.bool
};

export default PdfPreview;
