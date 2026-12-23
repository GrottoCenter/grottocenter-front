import { useEffect, useMemo, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { layerGroup, marker } from 'leaflet';
import { toDrawingLatLng, toDrawingPosition } from '@/utils/topography';
import { getDrawingPointIcon } from './drawingPointIcon';

// At overview the usual bounds can be narrower than the viewport. Include
// both frames so Leaflet doesn't snap the point back underneath the panel.
export const panDrawingBy = (map, offset, animate = false) => {
  const { min, max } = map.getPixelBounds();
  const limits = map
    .getBounds()
    .extend(map.options.maxBounds)
    .extend(map.unproject(min.add(offset)))
    .extend(map.unproject(max.add(offset)));
  map.setMaxBounds(limits);
  map.panBy(offset, { animate, duration: 0.2 });
};

// The panel grows as the point and its documents load. Only react to its
// geometry, never to map movement: users must stay free to pan away.
const keepMarkerVisible = (map, element, panel) => {
  let resizePending = false;
  const check = () => {
    // Documents can finish loading while the placement menu hides the panel.
    resizePending = window.getComputedStyle(panel).visibility === 'hidden';
    if (resizePending) return;
    const pin = element.querySelector('svg').getBoundingClientRect();
    const card = panel.getBoundingClientRect();
    if (
      pin.right <= card.left ||
      pin.left >= card.right ||
      pin.bottom <= card.top ||
      pin.top >= card.bottom
    )
      return;

    const gap = 12;
    const offset =
      map.getSize().x < 600
        ? [0, pin.bottom - card.top + gap]
        : [pin.left - card.right - gap, 0];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    panDrawingBy(map, offset, !reduceMotion.matches);
  };
  const observer = new ResizeObserver(check);
  observer.observe(panel);
  return {
    checkPendingResize: () => {
      if (resizePending) check();
    },
    disconnect: () => observer.disconnect()
  };
};

const useSelectedMarker = (map, item, panelRef, isPanelVisible) => {
  const panelObserver = useRef(null);
  useEffect(() => {
    if (!item || !panelRef.current) return undefined;
    const element = item.getElement();
    element.classList.add('active');
    item.setZIndexOffset(1000);
    const observer = keepMarkerVisible(map, element, panelRef.current);
    panelObserver.current = observer;
    return () => {
      observer.disconnect();
      panelObserver.current = null;
      element.classList.remove('active');
      item.setZIndexOffset(0);
    };
  }, [map, item, panelRef]);
  useEffect(() => {
    if (isPanelVisible) panelObserver.current?.checkPendingResize();
  }, [isPanelVisible]);
};

const useDraftMarker = (map, width, height, draft, onMove) => {
  const [movingMarker, setMovingMarker] = useState(null);
  useEffect(() => {
    if (!draft) return undefined;
    const pos = toDrawingLatLng(draft, width, height);
    const item = marker(pos, {
      title: draft.label,
      keyboard: !onMove,
      draggable: Boolean(onMove),
      zIndexOffset: 1000,
      icon: getDrawingPointIcon()
    }).addTo(map);
    const element = item.getElement();
    element.classList.add('drawing-pin', 'active');
    element.setAttribute('aria-label', draft.label);
    setMovingMarker(item);
    const click = event => {
      const position = toDrawingPosition(event.latlng, width, height);
      if (position) onMove(position);
    };
    if (onMove) {
      item.on('dragend', () => {
        const next = toDrawingPosition(item.getLatLng(), width, height);
        if (next) onMove(next);
        else item.setLatLng(pos);
      });
      map.on('click', click);
    }
    return () => {
      setMovingMarker(null);
      map.off('click', click);
      item.remove();
    };
  }, [map, width, height, draft, onMove]);
  return movingMarker;
};

export const useDrawingMarkers = ({
  map,
  width,
  height,
  points,
  selectedId,
  panelRef,
  isPanelVisible,
  onSelect,
  hidden,
  draft,
  onMove
}) => {
  const { formatMessage } = useIntl();

  // Keep the layer stable when the selection or the draft position changes.
  const markers = useMemo(() => {
    const pins = new Map();
    if (!hidden)
      points.forEach(point => {
        pins.set(
          point.pointId,
          marker(toDrawingLatLng(point, width, height), {
            title: point.label,
            icon: getDrawingPointIcon(point.documentCount)
          })
        );
      });
    return pins;
  }, [points, width, height, hidden]);

  useEffect(() => {
    const group = layerGroup().addTo(map);
    markers.forEach(item => {
      item.addTo(group);
      const element = item.getElement();
      element.classList.add('drawing-pin');
      element.setAttribute('aria-label', item.options.title);
    });
    return () => group.remove();
  }, [map, markers]);

  // Even a no-op marker listener stops Leaflet from passing clicks to the map.
  useEffect(() => {
    if (!onSelect) return undefined;
    const unsubscribe = Array.from(markers, ([id, item]) => {
      const handleClick = () => onSelect(id);
      item.on('click', handleClick);
      return () => item.off('click', handleClick);
    });
    return () => unsubscribe.forEach(remove => remove());
  }, [markers, onSelect]);

  useEffect(() => {
    points.forEach(point => {
      const element = markers.get(point.pointId)?.getElement();
      if (element && point.documentCount > 0) {
        element.dataset.documentCount = point.documentCount;
        element.setAttribute(
          'aria-description',
          `${formatMessage({ id: 'Documents' })} (${point.documentCount})`
        );
      }
    });
  }, [map, points, markers, formatMessage]);

  // While moving, only the draft should be visible for this point.
  const original = markers.get(draft?.pointId);
  useEffect(() => {
    if (!original) return undefined;
    const element = original.getElement();
    element.style.display = 'none';
    return () => {
      element.style.display = '';
    };
  }, [map, original]);
  useSelectedMarker(
    map,
    draft ? null : markers.get(selectedId),
    panelRef,
    isPanelVisible
  );
  return useDraftMarker(map, width, height, draft, onMove);
};
