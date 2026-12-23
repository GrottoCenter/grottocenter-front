import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, useMediaQuery } from '@mui/material';
import { styled } from '@mui/material/styles';
import FitScreen from '@mui/icons-material/FitScreen';
import { useIntl } from 'react-intl';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import {
  overlayInteraction,
  overlaySurface
} from '@/components/common/MediaPreviewControls';

// The bitmap already fits at 100%; smaller zooms would leave unused space.
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const INITIAL_VIEW = { zoom: MIN_ZOOM, x: 0, y: 0 };
const TAP_SLOP = 10;
const DOUBLE_TAP_MS = 300;
const SWIPE_DURATION = 180;
const LOADING_DELAY_MS = 250;

const touchDistance = ([first, second]) =>
  Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);

// Ease the offset back to zero as the available zoom decreases. At a
// displayed 100% the image must already be centered, including wheel rounding.
const zoomView = (view, value) => {
  const zoom = Math.min(value, MAX_ZOOM);
  if (Math.round(zoom * 100) <= 100) return INITIAL_VIEW;
  const ratio =
    zoom < view.zoom ? (zoom - MIN_ZOOM) / (view.zoom - MIN_ZOOM) : 1;
  return { zoom, x: view.x * ratio, y: view.y * ratio };
};

// The zoom readout also resets the view, using the lightbox overlay treatment.
// MediaLightbox's TopBar has 1.5 spacing units of padding and 6-unit controls.
// A 2-unit offset centers this 5-unit control on the same row.
const ZoomResetButton = styled(ButtonBase)`
  position: absolute;
  top: ${({ theme }) => theme.spacing(2)};
  left: ${({ theme }) => theme.spacing(1.5)};
  z-index: 3;
  ${({ theme }) => overlaySurface(theme)}
  ${overlayInteraction}
  height: ${({ theme }) => theme.spacing(5)};
  min-width: ${({ theme }) => theme.spacing(5)};
  padding: ${({ theme }) => theme.spacing(0, 1.5)};
  border-radius: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing(0.5)};
  font-size: 0.875rem;
  font-weight: 500;
  @media (max-width: 359px) {
    padding: 0 ${({ theme }) => theme.spacing(0.75)};
    svg {
      display: none;
    }
  }
  user-select: none;
  transition: opacity 0.2s;
`;

const LightboxImage = styled('img')`
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  display: block;
  flex-shrink: 0;
  user-select: none;
`;

const Thumbnail = styled('img')`
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
`;

const FlatImagePreview = ({
  src,
  imageKey = src,
  previewSrc,
  alt,
  isActive = true,
  onTap,
  onSwipe,
  previousPreview,
  nextPreview
}) => {
  const { formatMessage } = useIntl();
  const [view, setView] = useState(INITIAL_VIEW);
  const { zoom, x, y } = view;
  const [isDragging, setIsDragging] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [image, setImage] = useState({ key: imageKey, isLoading: true });
  const { isLoading, aspectRatio, showIndicator } = image;
  // Keep the track mounted across slides so React can move the same thumbnail
  // into the center while the new original loads.
  if (image.key !== imageKey) {
    setImage({ key: imageKey, isLoading: true });
    setView(INITIAL_VIEW);
    setIsDragging(false);
    setSwipeOffset(0);
  }
  const dragStart = useRef(null);
  const gesture = useRef(null);
  const pendingTap = useRef(null);
  const track = useRef(null);
  const animation = useRef(null);
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const preview = swipeOffset < 0 ? nextPreview : previousPreview;

  let panCursor = 'default';
  if (zoom > MIN_ZOOM) panCursor = isDragging ? 'grabbing' : 'grab';

  useEffect(() => {
    if (!isLoading || !isActive) return undefined;
    const timer = setTimeout(() => {
      setImage(current => ({ ...current, showIndicator: true }));
    }, LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [imageKey, isLoading, isActive]);

  const handleImageLoad = async ({ currentTarget: original }) => {
    // Keep the preview in place until the browser can paint the bitmap.
    // Some browsers reject decode() even for a successfully loaded image.
    if (original.decode) {
      await original.decode().catch(() => {});
    }
    if (!original.isConnected) return;
    const { naturalWidth, naturalHeight } = original;
    setImage({
      key: imageKey,
      isLoading: false,
      aspectRatio:
        naturalWidth && naturalHeight ? naturalWidth / naturalHeight : null
    });
  };

  const clearTap = useCallback(() => {
    clearTimeout(pendingTap.current?.timer);
    pendingTap.current = null;
  }, []);

  const handleMouseUp = () => {
    dragStart.current = null;
    setIsDragging(false);
  };

  const handleResetZoom = () => {
    clearTap();
    handleMouseUp();
    setView(INITIAL_VIEW);
  };

  // Wheel needs a non-passive listener. Touch gestures are owned by the
  // stage via touch-action: none, leaving caption and toolbar events alone.
  const contentRef = useCallback(
    node => {
      if (!node) return undefined;
      const handleWheel = event => {
        event.preventDefault();
        event.stopPropagation();
        const delta = event.deltaY > 0 ? -0.2 : 0.2;
        clearTap();
        handleMouseUp();
        setView(current => zoomView(current, current.zoom + delta));
      };
      node.addEventListener('wheel', handleWheel, { passive: false });
      return () => node.removeEventListener('wheel', handleWheel);
    },
    [clearTap]
  );

  const handleMouseDown = e => {
    if (zoom > MIN_ZOOM) {
      e.preventDefault();
      setIsDragging(true);
      dragStart.current = { x: e.clientX - x, y: e.clientY - y };
    }
  };

  const handleMouseMove = e => {
    const start = dragStart.current;
    if (!start || zoom === MIN_ZOOM) return;
    e.preventDefault();
    setView({ zoom, x: e.clientX - start.x, y: e.clientY - start.y });
  };

  const cancelGesture = () => {
    clearTap();
    gesture.current = null;
    setSwipeOffset(0);
    setIsDragging(false);
  };

  const handleTouchStart = e => {
    if (!isActive || animation.current) return;
    const { touches } = e;
    if (touches.length > 1) {
      cancelGesture();
      if (touches.length === 2) {
        gesture.current = {
          mode: 'pinch',
          distance: touchDistance(touches),
          view
        };
        setIsDragging(true);
      }
      return;
    }
    const { clientX, clientY } = touches[0];
    gesture.current = { mode: 'tap', clientX, clientY, view };
  };

  const handleTouchMove = e => {
    const start = gesture.current;
    if (!start) return;
    const { touches } = e;
    if (start.mode === 'pinch') {
      if (touches.length === 2 && start.distance > 0) {
        setView(
          zoomView(
            start.view,
            (start.view.zoom * touchDistance(touches)) / start.distance
          )
        );
      }
      return;
    }
    if (touches.length !== 1) return;
    const dx = touches[0].clientX - start.clientX;
    const dy = touches[0].clientY - start.clientY;
    if (start.mode === 'tap') {
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      clearTap();
      if (start.view.zoom > MIN_ZOOM) {
        start.mode = 'pan';
        setIsDragging(true);
      } else if (onSwipe && Math.abs(dx) > Math.abs(dy)) {
        start.mode = 'swipe';
      } else {
        gesture.current = null;
        return;
      }
    }
    if (start.mode === 'pan') {
      setView({ ...start.view, x: start.view.x + dx, y: start.view.y + dy });
    } else {
      start.offset = dx;
      setSwipeOffset(dx);
    }
  };

  const handleTap = start => {
    const last = pendingTap.current;
    clearTap();
    if (
      last &&
      Math.hypot(start.clientX - last.clientX, start.clientY - last.clientY) <
        40
    ) {
      setView(zoom > MIN_ZOOM ? INITIAL_VIEW : { ...INITIAL_VIEW, zoom: 2.5 });
      return;
    }
    pendingTap.current = {
      clientX: start.clientX,
      clientY: start.clientY,
      timer: setTimeout(() => {
        pendingTap.current = null;
        onTap?.();
      }, DOUBLE_TAP_MS)
    };
  };

  const finishSwipe = (offset, width) => {
    const step = offset < 0 ? 1 : -1;
    const shouldNavigate =
      Math.abs(offset) >= Math.min(90, Math.max(40, width * 0.2));
    const finish = () => {
      if (!shouldNavigate) animation.current = null;
      setSwipeOffset(0);
      if (shouldNavigate) onSwipe?.(step);
    };
    if (reduceMotion || !track.current?.animate) {
      finish();
      return;
    }
    const target = shouldNavigate ? -step * width : 0;
    animation.current = track.current.animate(
      [
        { transform: `translateX(${offset}px)` },
        { transform: `translateX(${target}px)` }
      ],
      {
        duration: SWIPE_DURATION,
        easing: 'ease-out',
        // Hold the final frame until the new slide takes over.
        fill: shouldNavigate ? 'forwards' : 'none'
      }
    );
    animation.current.onfinish = finish;
  };

  const handleTouchEnd = e => {
    const start = gesture.current;
    gesture.current = null;
    setIsDragging(false);
    // Lifting fingers one by one after a pinch must never trigger a tap.
    if (!start || e.touches.length) return;
    if (start.mode === 'tap') handleTap(start);
    if (start.mode === 'swipe')
      finishSwipe(start.offset, e.currentTarget.clientWidth);
  };

  useLayoutEffect(() => {
    if (!isActive) {
      setView(INITIAL_VIEW);
      setIsDragging(false);
      setSwipeOffset(0);
    }
    return () => {
      gesture.current = null;
      dragStart.current = null;
      clearTap();
      animation.current?.cancel();
      animation.current = null;
    };
  }, [imageKey, isActive, clearTap]);

  return (
    <Box
      ref={contentRef}
      data-testid="lightbox-image-stage"
      aria-busy={isLoading}
      sx={{
        position: 'absolute',
        inset: 0,
        containerType: 'size',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        touchAction: 'none'
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchCancel={cancelGesture}
      onTouchEnd={handleTouchEnd}>
      <Box
        ref={track}
        sx={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        style={{ transform: `translateX(${swipeOffset}px)` }}>
        {isLoading && previewSrc && previewSrc !== src && (
          <Thumbnail
            key={previewSrc}
            data-testid="lightbox-loading-preview"
            alt=""
            aria-hidden="true"
            src={previewSrc}
            style={{ left: 0 }}
          />
        )}
        {swipeOffset !== 0 && preview && (
          <Thumbnail
            key={preview === previewSrc ? 'duplicate' : preview}
            alt=""
            aria-hidden="true"
            src={preview}
            style={{ left: swipeOffset < 0 ? '100%' : '-100%' }}
          />
        )}
        <LightboxImage
          key={imageKey}
          data-testid="lightbox-image"
          src={src}
          alt={alt}
          draggable={false}
          onLoad={handleImageLoad}
          onError={() => setImage({ key: imageKey, isLoading: false })}
          sx={{
            backgroundColor: aspectRatio ? 'common.white' : 'transparent'
          }}
          style={{
            opacity: isLoading ? 0 : 1,
            // Fit the backing to the bitmap rather than a full-screen object-fit box.
            width: aspectRatio
              ? `min(100cqw, ${100 * aspectRatio}cqh)`
              : '100%',
            height: aspectRatio
              ? `min(100cqh, ${100 / aspectRatio}cqw)`
              : '100%',
            transform: `scale(${zoom}) translate(${x / zoom}px, ${y / zoom}px)`,
            transition: isDragging || reduceMotion ? 'none' : 'transform 0.2s',
            transformOrigin: 'center',
            cursor: panCursor
          }}
        />
      </Box>
      {isLoading && showIndicator && swipeOffset === 0 && (
        <Box
          sx={theme => ({
            ...overlaySurface(theme),
            position: 'absolute',
            pointerEvents: 'none',
            p: 2,
            borderRadius: 2
          })}>
          <LoadingIndicator />
        </Box>
      )}

      {zoom !== MIN_ZOOM && (
        <ZoomResetButton
          onClick={handleResetZoom}
          // The image behind reads raw pointer and touch events to pan and to
          // detect a double-tap zoom. Without stopping them here, pressing the
          // button would also grab the image, and a tap would count towards
          // the double-tap that zooms it back in — undoing the reset.
          onMouseDown={e => e.stopPropagation()}
          onTouchStart={e => e.stopPropagation()}
          onTouchEnd={e => e.stopPropagation()}
          aria-label={formatMessage({ id: 'Reset zoom' })}>
          <FitScreen fontSize="small" />
          {`${Math.round(zoom * 100)}%`}
        </ZoomResetButton>
      )}
    </Box>
  );
};

FlatImagePreview.propTypes = {
  src: PropTypes.string.isRequired,
  imageKey: PropTypes.string,
  previewSrc: PropTypes.string,
  alt: PropTypes.string.isRequired,
  isActive: PropTypes.bool,
  onTap: PropTypes.func,
  onSwipe: PropTypes.func,
  previousPreview: PropTypes.string,
  nextPreview: PropTypes.string
};

export default FlatImagePreview;
