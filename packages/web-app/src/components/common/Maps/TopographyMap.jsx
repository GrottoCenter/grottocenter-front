import {
  lazy,
  Suspense,
  useCallback,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import { CRS, imageOverlay, latLngBounds, map as createMap } from 'leaflet';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import {
  PreviewControls,
  PreviewControlDivider,
  PreviewControlButton
} from '@/components/common/MediaPreviewControls';
import { getDrawingBounds } from '@/utils/topography';
import { addDrawing } from './drawingLayer';

const DrawingPoints = lazy(() => import('./DrawingPoints'));

const clampToSheet = value => Math.max(0, Math.min(1, value));

const TopographyMap = ({
  src,
  alt,
  width,
  height,
  svgImage,
  pdfPage,
  fileId,
  initialPointId,
  pageControls,
  onError,
  views,
  viewKey
}) => {
  const { formatMessage, formatNumber } = useIntl();
  const [activeMap, setActiveMap] = useState(null);
  const [zoomControls, setZoomControls] = useState(null);
  const [areLayersVisible, setLayersVisible] = useState(true);
  const hostRef = useRef(null);
  const viewportRef = useRef(null);
  const controlsRef = useRef(null);
  const [zoom, setZoom] = useState(0);
  const mapRef = useRef(null);
  const fitRef = useRef(null);
  const previewRef = useRef(null);
  const minimapRef = useRef(null);
  const [isRendering, setIsRendering] = useState(Boolean(pdfPage));
  const hasCanvas = Boolean(svgImage || pdfPage);
  const [overview, setOverview] = useState(null);

  // Reuse the overview bitmap instead of rendering a second time.
  const drawMinimap = useCallback(canvas => {
    minimapRef.current = canvas;
    const preview = previewRef.current;
    if (!canvas || !preview) return;
    const scale =
      (128 * window.devicePixelRatio) / Math.max(preview.width, preview.height);
    Object.assign(canvas, {
      width: Math.ceil(preview.width * scale),
      height: Math.ceil(preview.height * scale)
    });
    canvas
      .getContext('2d')
      .drawImage(preview, 0, 0, canvas.width, canvas.height);
  }, []);

  useLayoutEffect(() => {
    const host = hostRef.current;
    const bounds = latLngBounds(getDrawingBounds(width, height));
    const viewport = viewportRef.current;
    const controls = controlsRef.current;
    const map = createMap(host, {
      crs: CRS.Simple,
      zoomControl: false,
      // The global leaflet-rotate wheel listener can re-enable zoom on a
      // removed map when React reuses its container.
      rotateControl: false,
      shiftKeyRotate: false,
      pitchDrag: false,
      // Closing or switching sheets can unmount the pane mid-transition.
      // Apply zoom synchronously so Leaflet saves the final view on teardown.
      zoomAnimation: false,
      attributionControl: false,
      zoomSnap: 0,
      zoomDelta: 0.5,
      maxBoundsViscosity: 1
    });
    mapRef.current = map;
    setActiveMap(map);
    const savedView = views.get(viewKey);
    let atOverview = !savedView || savedView.atOverview;

    // Reserve room for the floating controls only when fitting the whole sheet.
    let fitCenter;
    const updateLimits = () => {
      const frame = host.getBoundingClientRect();
      const extraTop = viewport.getBoundingClientRect().top - frame.top;
      const extraBottom = frame.bottom - controls.getBoundingClientRect().top;
      const padding = 12;
      const scale = Math.min(
        Math.max(1, host.clientWidth - 2 * padding) / width,
        Math.max(1, host.clientHeight - 2 * padding - extraTop - extraBottom) /
          height
      );
      const minimumZoom = Math.log2(scale);
      // Keep wide profiles centred so zooming in stays on the drawing.
      const margin = (host.clientHeight - height * scale) / 2 - padding;
      const shiftUp = Math.max(0, extraBottom - margin) / scale;
      const shiftDown = Math.max(0, extraTop - margin) / scale;
      fitCenter = bounds.getCenter();
      fitCenter.lat += shiftDown - shiftUp;
      map.setMinZoom(minimumZoom);
      const zoomLevels = hasCanvas ? 4 : 2;
      map.setMaxZoom(Math.max(0, minimumZoom) + zoomLevels);
      // Leave space around the plan so an edge can be inspected at the centre.
      const limits = bounds.pad(0.35);
      map.setMaxBounds([
        [limits.getSouth() - 2 * shiftUp, limits.getWest()],
        [limits.getNorth() + 2 * shiftDown, limits.getEast()]
      ]);
    };
    const fit = () => {
      map.setView(fitCenter, map.getMinZoom(), { animate: false });
      atOverview = true;
      setOverview(null);
    };
    fitRef.current = fit;

    updateLimits();
    if (atOverview) fit();
    else map.setView(savedView.center, savedView.zoom, { animate: false });
    if (hasCanvas) {
      setIsRendering(Boolean(pdfPage));
      addDrawing(map, {
        svgImage,
        pdfPage,
        width,
        height,
        alt,
        onError,
        onReady: preview => {
          previewRef.current = preview;
          drawMinimap(minimapRef.current);
          setIsRendering(false);
        }
      });
    } else imageOverlay(src, bounds, { alt }).addTo(map);

    const markView = () => {
      setZoom(map.getZoom());
      atOverview =
        Math.abs(map.getZoom() - map.getMinZoom()) < 0.001 &&
        map.getCenter().equals(fitCenter, 1);
      const visible = map.getBounds();
      const left = clampToSheet(visible.getWest() / width);
      const right = clampToSheet(visible.getEast() / width);
      const top = clampToSheet(-visible.getNorth() / height);
      const bottom = clampToSheet(-visible.getSouth() / height);
      setOverview(
        right - left < 0.99 || bottom - top < 0.99
          ? { left, right, top, bottom }
          : null
      );
    };
    markView();
    map.on('moveend', markView);

    const observer = new ResizeObserver(() => {
      const shouldFit = atOverview;
      const center = map.getCenter();
      map.invalidateSize({ pan: false, debounceMoveend: false });
      updateLimits();
      if (shouldFit) fit();
      else map.setView(center, map.getZoom(), { animate: false });
    });
    observer.observe(host);
    observer.observe(controls);
    observer.observe(viewport);

    return () => {
      observer.disconnect();
      map.off('moveend', markView);
      views.set(viewKey, {
        center: map.getCenter(),
        zoom: map.getZoom(),
        atOverview
      });
      // Leaflet 1.9 removes the wheel listener but leaves its zoom timer running.
      const { _timer: pendingWheelZoom } = map.scrollWheelZoom;
      clearTimeout(pendingWheelZoom);
      map.remove();
      previewRef.current = null;
      mapRef.current = null;
      fitRef.current = null;
    };
  }, [
    src,
    alt,
    width,
    height,
    svgImage,
    pdfPage,
    onError,
    hasCanvas,
    drawMinimap,
    views,
    viewKey
  ]);

  const handleOverviewClick = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
    mapRef.current?.panTo(
      [-height * clampToSheet(y), width * clampToSheet(x)],
      { animate: false }
    );
  };

  return (
    <>
      {/* Leaflet fills the dialog. Only the controls stay below the header. */}
      <Box
        ref={hostRef}
        role="region"
        aria-label={alt}
        aria-busy={isRendering}
        data-testid="topography-map"
        sx={{
          position: 'absolute',
          inset: 0,
          '&&': { bgcolor: 'transparent' },
          zIndex: 0,
          WebkitTouchCallout: 'none',
          '& .drawing-pin > svg': {
            display: 'block',
            filter: 'drop-shadow(0 1px 2px rgb(0 0 0 / 40%))',
            transformOrigin: 'bottom center'
          },
          // Keep the tip on the drawing coordinate, even when selected.
          '& .drawing-pin:is(.active, :focus-visible)': {
            '& > svg': { transform: 'scale(1.25)' },
            '&[data-document-count] > svg': { transform: 'scale(1.18)' }
          },
          '& .drawing-pin.active > svg > path': {
            fill: theme => theme.palette.secondary.main
          },
          '& .drawing-pin::before': {
            content: '""',
            position: 'absolute',
            inset: theme => theme.spacing(-0.5, -0.75)
          },
          '& img.leaflet-image-layer': { bgcolor: 'white', boxShadow: 1 },
          '& canvas': {
            transformOrigin: 'top left',
            pointerEvents: 'none',
            bgcolor: 'white'
          }
        }}
      />
      <Box
        ref={viewportRef}
        sx={{
          '--controls-bottom': theme =>
            `max(${theme.spacing(2)}, env(safe-area-inset-bottom))`,
          flex: 1,
          minHeight: 0,
          position: 'relative',
          pointerEvents: 'none',
          '& > *': { pointerEvents: 'auto' }
        }}>
        {fileId && activeMap && !isRendering && (
          <Suspense fallback={null}>
            <DrawingPoints
              map={activeMap}
              zoomControls={zoomControls}
              areLayersVisible={areLayersVisible}
              onLayersVisibilityChange={setLayersVisible}
              width={width}
              height={height}
              fileId={fileId}
              initialPointId={initialPointId}
            />
          </Suspense>
        )}
        {isRendering && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              color: 'common.white',
              '&&': { pointerEvents: 'none' }
            }}>
            <LoadingIndicator />
          </Box>
        )}
        {overview && !isRendering && (
          <Box
            data-testid="topography-minimap"
            component="button"
            type="button"
            aria-label={formatMessage({ id: 'topography.minimap' })}
            onClick={handleOverviewClick}
            sx={{
              position: 'absolute',
              insetInlineEnd: theme => theme.spacing(1.5),
              top: theme => ({
                xs: theme.spacing(1.5),
                [pageControls ? 'md' : 'sm']: 'auto'
              }),
              bottom: theme => ({
                [pageControls ? 'md' : 'sm']: theme.spacing(1.5)
              }),
              boxShadow: 2,
              cursor: 'crosshair',
              touchAction: 'manipulation',
              p: 0,
              overflow: 'hidden',
              '&:focus-visible': {
                outline: '2px solid white',
                outlineOffset: 2
              },
              bgcolor: 'white',
              lineHeight: 0,
              border: 1,
              borderColor: 'divider',
              maxWidth: { xs: 84, sm: 128 }
            }}>
            <Box
              component={hasCanvas ? 'canvas' : 'img'}
              ref={hasCanvas ? drawMinimap : undefined}
              src={hasCanvas ? undefined : src}
              alt={hasCanvas ? undefined : ''}
              sx={{
                width: 'auto',
                height: 'auto',
                maxWidth: '100%',
                maxHeight: { xs: 84, sm: 128 }
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                border: 2,
                borderColor: 'info.dark',
                boxShadow: '0 0 0 1px white, 0 0 0 100vmax rgba(0,0,0,0.35)',
                left: `${overview.left * 100}%`,
                right: `${(1 - overview.right) * 100}%`,
                top: `${overview.top * 100}%`,
                bottom: `${(1 - overview.bottom) * 100}%`
              }}
            />
          </Box>
        )}
        <Box
          ref={controlsRef}
          sx={{
            position: 'absolute',
            insetInline: theme => theme.spacing(1.5),
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            '&&': { pointerEvents: 'none' },
            '&& > *': {
              position: 'static',
              transform: 'none',
              pointerEvents: 'auto',
              maxWidth: '100%'
            },
            '& .MuiIconButton-root.Mui-disabled': {
              color: 'rgba(255,255,255,0.45)'
            },
            bottom: 'var(--controls-bottom)'
          }}>
          {pageControls && <PreviewControls>{pageControls}</PreviewControls>}
          <PreviewControls
            ref={setZoomControls}
            sx={{ '& .MuiIconButton-root': { flexShrink: 0 } }}>
            <PreviewControlButton
              label={formatMessage({ id: 'Zoom out' })}
              testId="topography-zoom-out"
              onClick={() => mapRef.current?.zoomOut()}>
              <RemoveIcon />
            </PreviewControlButton>
            <Typography
              variant="body2"
              component="span"
              sx={theme => ({
                fontVariantNumeric: 'tabular-nums',
                minWidth: '6ch',
                textAlign: 'center',
                // Make room for the points controls on narrow phones.
                [theme.breakpoints.down(360)]: {
                  '&:has(~ [aria-expanded])': { display: 'none' }
                }
              })}>
              {formatNumber(2 ** zoom, {
                style: 'percent',
                maximumFractionDigits: zoom < -6 ? 1 : 0
              })}
            </Typography>
            <PreviewControlButton
              label={formatMessage({ id: 'Zoom in' })}
              testId="topography-zoom-in"
              onClick={() => mapRef.current?.zoomIn()}>
              <AddIcon />
            </PreviewControlButton>
            <PreviewControlDivider />
            <PreviewControlButton
              label={formatMessage({ id: 'topography.fit' })}
              testId="topography-fit"
              onClick={() => fitRef.current?.()}>
              <FitScreenIcon />
            </PreviewControlButton>
          </PreviewControls>
        </Box>
      </Box>
    </>
  );
};

TopographyMap.propTypes = {
  fileId: PropTypes.number,
  initialPointId: PropTypes.number,
  src: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
  svgImage: PropTypes.instanceOf(HTMLImageElement),
  pdfPage: PropTypes.shape({
    getViewport: PropTypes.func.isRequired,
    render: PropTypes.func.isRequired
  }),
  pageControls: PropTypes.node,
  onError: PropTypes.func,
  views: PropTypes.instanceOf(Map).isRequired,
  viewKey: PropTypes.string.isRequired
};

export default TopographyMap;
