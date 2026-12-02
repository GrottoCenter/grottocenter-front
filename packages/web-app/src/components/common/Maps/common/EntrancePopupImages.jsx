import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMap, useMapEvents } from 'react-leaflet';
import { point, setOptions } from 'leaflet';
import PropTypes from 'prop-types';
import { useEntranceFeaturedImage } from '@/hooks';
import FileImage from '@/components/common/DocumentsList/FileImage';
import AppLink from '@/components/common/AppLink';
import { FilePropTypes } from '@/types/document.type';
import { getEntranceThumbnailFrame } from '@/utils/entranceThumbnail';
import { registerPopupImageMap } from '@/utils/mapPopup';

const pointPropType = PropTypes.oneOfType([
  PropTypes.arrayOf(PropTypes.number),
  PropTypes.shape({
    x: PropTypes.number.isRequired,
    y: PropTypes.number.isRequired
  })
]);

// Reveal text by this deadline, but keep the eager image loading off-layout so
// a slow connection can still complete one later upgrade to the photo layout.
const PREPARATION_TIMEOUT = 2000;

const EntrancePopupContent = ({
  file,
  isPending,
  entranceId,
  entranceName,
  popup
}) => {
  const map = useMap();
  // A text fallback can upgrade once; a completed photo layout stays stable.
  const [presentation, setPresentation] = useState(null);
  const hasMovedSinceFallbackRef = useRef(false);

  useEffect(() => {
    if (presentation) return undefined;
    const timeout = setTimeout(
      () =>
        setPresentation(
          previous =>
            previous ?? { file: null, photoFrame: null, isFallback: true }
        ),
      PREPARATION_TIMEOUT
    );
    return () => clearTimeout(timeout);
  }, [presentation]);

  useLayoutEffect(() => {
    if (!presentation && !isPending && !file)
      setPresentation({ file: null, photoFrame: null });
  }, [file, isPending, presentation]);

  const isWaitingForPhoto = !presentation || presentation.isFallback;
  const displayedFile = isWaitingForPhoto ? file : presentation.file;
  const photoFrame = presentation?.photoFrame;
  const hasPhoto = Boolean(presentation?.file);

  // Size against the map itself, including embedded maps and short screens.
  // Only enable autopan after metadata, image decoding and layout have settled.
  // A resize can still remeasure the same popup without reopening it.
  useLayoutEffect(() => {
    if (!presentation) return undefined;
    const element = popup.getElement();
    const mapContainer = map.getContainer();
    const layout = element.querySelector('.map-popup-entrance');
    const originalMaxHeight = popup.options.maxHeight;
    const originalPaddingTopLeft = popup.options.autoPanPaddingTopLeft;
    const originalPaddingBottomRight = popup.options.autoPanPaddingBottomRight;
    let measuredMapSize = map.getSize();
    let isUpdatingPopup = false;
    const handleMoveStart = () => {
      // Resizing can emit movestart before resize. Ignore it along with our
      // own autopan, preserving popup fitting after an orientation change.
      if (!isUpdatingPopup && map.getSize().equals(measuredMapSize))
        hasMovedSinceFallbackRef.current = true;
    };
    const updatePopup = () => {
      if (!popup.isOpen()) return;
      // Measure immediately, including a late photo upgrade. leaflet-rotate
      // skips autopan during an existing pan, so defer only the next movement.
      // Once the map moves after the text fallback, a late photo must respect
      // that view, including during a drag or a previously deferred autopan.
      const shouldAutoPan = !hasMovedSinceFallbackRef.current;
      const isPanning = map
        .getPane('mapPane')
        .classList.contains('leaflet-pan-anim');
      setOptions(popup, { autoPan: shouldAutoPan && !isPanning });
      isUpdatingPopup = true;
      popup.update();
      isUpdatingPopup = false;
      map.off('moveend', updatePopup);
      if (shouldAutoPan && isPanning) map.once('moveend', updatePopup);
      delete element.dataset.entrancePopupPreparing;
      element.removeAttribute('aria-busy');
    };
    const updateLayout = () => {
      if (!popup.isOpen()) return;
      measuredMapSize = map.getSize();
      const { x: width, y: height } = measuredMapSize;
      const bounds = mapContainer.getBoundingClientRect();
      const clippedTopLeft = point(
        Math.max(0, -bounds.left),
        Math.max(0, -bounds.top)
      );
      const clippedBottomRight = point(
        Math.max(0, bounds.right - window.innerWidth),
        Math.max(0, bounds.bottom - window.innerHeight)
      );
      const availableWidth = width - clippedTopLeft.x - clippedBottomRight.x;
      const searchBounds = mapContainer
        .querySelector('input[role="combobox"]')
        ?.getBoundingClientRect();
      const topControlsHeight = searchBounds
        ? Math.max(0, searchBounds.bottom - Math.max(0, bounds.top) + 8)
        : 0;
      const availableHeight =
        height - clippedTopLeft.y - clippedBottomRight.y - topControlsHeight;
      const photoRatio = presentation.photoFrame?.ratio;
      const leftControlsWidth =
        photoRatio > 1
          ? (mapContainer
              .querySelector('.leaflet-top.leaflet-left')
              ?.getBoundingClientRect().width ?? 0)
          : 0;
      // Keep the close button clear of the map's right-hand controls too.
      const controlsWidth =
        mapContainer
          .querySelector('.leaflet-top.leaflet-right')
          ?.getBoundingClientRect().width ?? 0;
      // Leave room for content margins, the wrapper and autopan padding.
      const contentWidth = Math.max(
        0,
        Math.min(300, availableWidth - leftControlsWidth - controlsWidth - 48)
      );
      const maxHeight = Math.max(80, availableHeight - 60);
      let photoHeight = Math.min(160, Math.max(0, availableHeight * 0.3));
      element.style.setProperty('--map-popup-width', `${contentWidth}px`);
      if (layout) {
        layout.dataset.photoLayout =
          photoRatio < 1 && contentWidth >= 288 ? 'side' : 'top';
        if (photoRatio > 1) {
          // Give landscape photos the full row whenever the details fit too.
          const detailsHeight =
            layout.querySelector('.map-popup-details')?.getBoundingClientRect()
              .height ?? 0;
          const rowGap =
            parseFloat(window.getComputedStyle(layout).rowGap) || 0;
          photoHeight = Math.max(0, maxHeight - detailsHeight - rowGap);
        }
      }
      element.style.setProperty('--map-popup-photo-height', `${photoHeight}px`);
      setOptions(popup, {
        maxHeight,
        autoPanPaddingTopLeft: point(
          originalPaddingTopLeft || popup.options.autoPanPadding
        ).add(clippedTopLeft.add([leftControlsWidth, topControlsHeight])),
        autoPanPaddingBottomRight: point(
          originalPaddingBottomRight || popup.options.autoPanPadding
        ).add(clippedBottomRight.add([controlsWidth, 0]))
      });
      updatePopup();
    };
    updateLayout();
    if (presentation.isFallback) map.on('movestart dragstart', handleMoveStart);
    map.on('resize', updateLayout);
    window.addEventListener('resize', updateLayout);
    return () => {
      map.off('resize', updateLayout);
      map.off('movestart dragstart', handleMoveStart);
      map.off('moveend', updatePopup);
      window.removeEventListener('resize', updateLayout);
      element.style.removeProperty('--map-popup-width');
      element.style.removeProperty('--map-popup-photo-height');
      if (layout) delete layout.dataset.photoLayout;
      setOptions(popup, {
        maxHeight: originalMaxHeight,
        autoPanPaddingTopLeft: originalPaddingTopLeft,
        autoPanPaddingBottomRight: originalPaddingBottomRight
      });
    };
  }, [map, popup, presentation]);
  if (!displayedFile) return null;

  const handleLoad = ({ currentTarget: image }) => {
    const finish = () => {
      if (!popup.isOpen() || !image.isConnected) return;
      if (!image.naturalWidth || !image.naturalHeight) return;
      setPresentation(previous => {
        if (previous && !previous.isFallback) return previous;
        return {
          file: displayedFile,
          photoFrame: getEntranceThumbnailFrame(
            image.naturalWidth / image.naturalHeight
          )
        };
      });
    };
    // decode() also covers images already cached by the browser. A decoding
    // failure must not prevent the normal load/error fallback from completing.
    if (image.decode)
      image
        .decode()
        .catch(() => {})
        .then(finish);
    else finish();
  };

  return (
    <AppLink
      to={`/ui/entrances/${entranceId}`}
      className={hasPhoto ? 'map-popup-photo' : undefined}
      hidden={!hasPhoto}
      data-testid="entrance-popup-photo">
      <FileImage
        key={displayedFile.id}
        file={displayedFile}
        alt={entranceName}
        sizes="300px"
        loading="eager"
        onLoad={handleLoad}
        onUnavailable={() => setPresentation({ file: null, photoFrame: null })}
        sx={{
          width: photoFrame
            ? `min(100%, calc(var(--map-popup-photo-height, 160px) * ${photoFrame.ratio}))`
            : 'auto',
          height: 'auto',
          aspectRatio: photoFrame?.ratio,
          maxWidth: '100%',
          maxHeight: 'var(--map-popup-photo-height, 160px)',
          borderRadius: 2,
          outline: '1px solid',
          outlineColor: 'divider',
          outlineOffset: -1,
          objectFit: photoFrame?.objectFit ?? 'contain',
          display: 'block'
        }}
      />
    </AppLink>
  );
};

EntrancePopupContent.propTypes = {
  file: FilePropTypes,
  isPending: PropTypes.bool.isRequired,
  entranceId: PropTypes.number.isRequired,
  entranceName: PropTypes.string.isRequired,
  popup: PropTypes.shape({
    isOpen: PropTypes.func.isRequired,
    update: PropTypes.func.isRequired,
    getElement: PropTypes.func.isRequired,
    options: PropTypes.shape({
      maxHeight: PropTypes.number,
      autoPanPadding: pointPropType,
      autoPanPaddingTopLeft: pointPropType,
      autoPanPaddingBottomRight: pointPropType
    }).isRequired
  }).isRequired
};

// A single map listener covers marker, search and navigation-target popups.
// React portals keep image error handlers alive inside Leaflet's static HTML.
const EntrancePopupImages = () => {
  const map = useMap();
  const [active, setActive] = useState(null);
  const originalsRef = useRef(new Map());
  useEffect(() => registerPopupImageMap(map), [map]);
  useEffect(() => {
    const originals = originalsRef.current;
    return () => {
      originals.forEach((content, popup) => {
        popup.close();
        popup.setContent(content);
      });
      originals.clear();
    };
  }, []);
  useMapEvents({
    popupopen: ({ popup }) => {
      const slot = popup
        .getElement()
        ?.querySelector('[data-entrance-popup-image]');
      const id = Number(slot?.dataset.entrancePopupImage);
      if (slot && id > 0) {
        // update() re-applies string contents and would destroy the portal.
        // Preserve these DOM nodes while Leaflet measures the photo, and put
        // the original lazy renderer back when the popup closes.
        const contentNode = slot.closest('.leaflet-popup-content');
        const content = document.createElement('div');
        while (contentNode.firstChild)
          content.appendChild(contentNode.firstChild);
        originalsRef.current.set(popup, popup.getContent());
        popup.setContent(content);
      }
      setActive(slot && id > 0 ? { popup, slot, id } : null);
    },
    popupclose: ({ popup }) => {
      setActive(previous => (previous?.popup === popup ? null : previous));
      const original = originalsRef.current.get(popup);
      if (original !== undefined) {
        // popupclose fires while Leaflet still has a map reference. Restoring
        // the lazy content must not start another pan while the popup closes.
        setOptions(popup, { autoPan: false });
        popup.setContent(original);
        originalsRef.current.delete(popup);
      }
    }
  });
  const { data, isPending } = useEntranceFeaturedImage(active?.id);

  if (!active?.popup.isOpen()) return null;
  return createPortal(
    <EntrancePopupContent
      file={data?.featuredFile ?? null}
      isPending={isPending}
      entranceId={active.id}
      entranceName={data?.name ?? ''}
      popup={active.popup}
    />,
    active.slot
  );
};

export default EntrancePopupImages;
