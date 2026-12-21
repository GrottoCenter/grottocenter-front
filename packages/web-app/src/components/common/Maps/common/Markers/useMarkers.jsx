import { useRef, useCallback, useEffect } from 'react';
import { useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { useMediaQuery } from '@mui/material';
import { createMapPopup } from '@/utils/mapPopup';
import useRenderPopup from './useRenderPopup';
import { bindMapTooltip } from './tooltipHelpers';

const useMarkers = ({
  icon,
  circleMarkerStyle,
  popupContent = null,
  tooltipContent = null,
  onMarkerClick = null,
  onMarkerOver = null,
  onMarkerOut = null,
  onPopupOpen = null,
  onPopupClose = null,
  shouldFitMapBound = false,
  shouldReplaceMarker = null,
  markerOptions = null
}) => {
  const map = useMap();
  // Map<id, L.Marker> for O(1) lookups during diff
  const markersRef = useRef(new Map());
  const recordsRef = useRef(new Map());
  const renderPopup = useRenderPopup();
  const isTouch = useMediaQuery('(pointer: coarse)');

  const createLeafletMarker = useCallback(
    marker => {
      const { latitude, longitude } = marker;

      let markerEl;
      if (circleMarkerStyle) {
        const style =
          typeof circleMarkerStyle === 'function'
            ? circleMarkerStyle(marker)
            : circleMarkerStyle;
        markerEl = L.circleMarker([latitude, longitude], style);
      } else {
        const options =
          typeof markerOptions === 'function'
            ? markerOptions(marker)
            : markerOptions;
        markerEl = L.marker([latitude, longitude], {
          icon: typeof icon === 'function' ? icon(marker) : icon,
          ...options
        });
        // Leaflet only applies alt to images. Give div icons an accessible
        // name without triggering a native tooltip alongside Leaflet's.
        if (options?.alt && markerEl.options.icon instanceof L.DivIcon) {
          markerEl.on('add', () => {
            markerEl.getElement().setAttribute('aria-label', options.alt);
          });
        }
      }

      // Lazy popup: content is rendered only when the popup is opened
      if (popupContent) {
        markerEl.bindPopup(
          createMapPopup(() => renderPopup(popupContent(marker)), map)
        );
      }

      // Tooltips are a hover affordance, and binding one makes Leaflet listen
      // for mouseover/mouseout on the marker. That turns the marker into a
      // hoverable element, and iOS Safari then withholds the click of the first
      // tap on such an element: only the hover events are delivered, so the
      // tooltip opens while `_openPopup` never runs. The popup — the only thing
      // carrying a link to the entrance page — stays unreachable, and the
      // second tap lands on a tooltip that Leaflet renders with
      // `pointer-events: none`, passing through to the map which closes it.
      // Binding them only where a pointer can hover removes the conflict at the
      // source; on touch the first tap now opens the popup directly.
      // tooltipContent returns plain text, shown as text, or makeIconTooltip
      // markup (see bindMapTooltip).
      if (tooltipContent && !isTouch) {
        bindMapTooltip(markerEl, tooltipContent(marker), { opacity: 1 });
      }

      // Registered on its own rather than alongside the tooltip: PracticeOverlay
      // drives its navigation through this callback, so tying it to the tooltip
      // would silently disable it on the very devices we are fixing here.
      if (onMarkerClick) {
        markerEl.on('click', () => onMarkerClick(marker));
        if (markerEl.options.keyboard && !popupContent) {
          markerEl.on('keydown', ({ originalEvent }) => {
            if (['Enter', ' '].includes(originalEvent.key)) {
              L.DomEvent.stop(originalEvent);
              onMarkerClick(marker);
            }
          });
        }
      }

      // Callbacks must stay stable: retained markers keep their event closures.
      // Callers can opt into replacing changed records with shouldReplaceMarker.
      if (onMarkerOver) markerEl.on('mouseover', () => onMarkerOver(marker));
      if (onMarkerOut) markerEl.on('mouseout', () => onMarkerOut(marker));
      if (onPopupOpen) markerEl.on('popupopen', () => onPopupOpen(marker));
      if (onPopupClose) markerEl.on('popupclose', () => onPopupClose(marker));

      return markerEl;
    },
    [
      map,
      icon,
      circleMarkerStyle,
      popupContent,
      renderPopup,
      tooltipContent,
      isTouch,
      onMarkerClick,
      onMarkerOver,
      onMarkerOut,
      onPopupOpen,
      onPopupClose,
      markerOptions
    ]
  );

  const updateMarkers = useCallback(
    newMarkers => {
      const currentMap = markersRef.current;

      if (!newMarkers || newMarkers.length === 0) {
        // Remove all markers
        for (const m of currentMap.values()) m.remove();
        currentMap.clear();
        recordsRef.current.clear();
        return;
      }

      const newIds = new Set();
      for (const m of newMarkers) newIds.add(m.id);

      // Remove markers no longer present
      for (const [id, leafletMarker] of currentMap) {
        if (!newIds.has(id)) {
          leafletMarker.remove();
          currentMap.delete(id);
          recordsRef.current.delete(id);
        }
      }

      // Add markers that are new
      let addedCount = 0;
      for (const marker of newMarkers) {
        if (shouldReplaceMarker) {
          const previous = recordsRef.current.get(marker.id);
          if (previous && shouldReplaceMarker(previous, marker)) {
            currentMap.get(marker.id)?.remove();
            currentMap.delete(marker.id);
          }
          recordsRef.current.set(marker.id, marker);
        }
        if (!currentMap.has(marker.id)) {
          const leafletMarker = createLeafletMarker(marker);
          leafletMarker.addTo(map);
          currentMap.set(marker.id, leafletMarker);
          addedCount += 1;
        }
      }

      // Fit bounds on initial load if requested
      if (
        shouldFitMapBound &&
        currentMap.size > 0 &&
        addedCount === currentMap.size
      ) {
        map.fitBounds(
          Array.from(currentMap.values()).map(m => m.getLatLng()),
          { padding: [40, 40], maxZoom: 16 }
        );
      }
    },
    [map, createLeafletMarker, shouldFitMapBound, shouldReplaceMarker]
  );

  // Cleanup all markers on unmount
  useEffect(() => {
    const currentMarkers = markersRef.current;
    const currentRecords = recordsRef.current;
    return () => {
      for (const m of currentMarkers.values()) m.remove();
      currentMarkers.clear();
      currentRecords.clear();
    };
  }, []);

  return updateMarkers;
};

export default useMarkers;
