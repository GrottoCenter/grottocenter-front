import { useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { layerGroup, marker } from 'leaflet';
import { toDrawingLatLng, toDrawingPosition } from '@/utils/topography';
import { getDrawingPointIcon } from './drawingPointIcon';

// Leaflet synthesizes contextmenu on some touch browsers only. Cancel
// our fallback as soon as the gesture becomes a pan or pinch.
export const useDrawingMenu = (map, width, height, onOpen) => {
  useEffect(() => {
    if (!onOpen) return undefined;
    const host = map.getContainer();
    let timer;
    let start;
    const cancel = () => {
      clearTimeout(timer);
      start = null;
    };
    const open = ({ clientX: left, clientY: top, target }) => {
      cancel();
      if (target.closest('.leaflet-marker-icon')) return;
      const position = toDrawingPosition(
        map.mouseEventToLatLng({ clientX: left, clientY: top }),
        width,
        height
      );
      if (position) onOpen({ left, top, position });
    };
    const context = event => {
      event.preventDefault();
      open(event);
    };
    const down = event => {
      if (event.pointerType !== 'touch') return;
      cancel();
      if (!event.isPrimary) return;
      start = event;
      timer = setTimeout(() => open(event), 550);
    };
    const move = event => {
      if (
        start &&
        Math.hypot(
          start.clientX - event.clientX,
          start.clientY - event.clientY
        ) > 8
      )
        cancel();
    };
    const events = {
      contextmenu: context,
      pointerdown: down,
      pointermove: move,
      pointerup: cancel,
      pointercancel: cancel
    };
    Object.entries(events).forEach(([name, fn]) =>
      host.addEventListener(name, fn)
    );
    map.on('movestart', cancel);
    return () => {
      cancel();
      map.off('movestart', cancel);
      Object.entries(events).forEach(([name, fn]) =>
        host.removeEventListener(name, fn)
      );
    };
  }, [map, width, height, onOpen]);
};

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
  const [movingMarker, setMovingMarker] = useState(null);
  const panelObserver = useRef(null);
  useEffect(() => {
    const group = layerGroup().addTo(map);
    const pin = (point, active, draggable = false) => {
      const pos = toDrawingLatLng(point, width, height);
      const item = marker(pos, {
        title: point.label,
        keyboard: !draggable,
        draggable,
        zIndexOffset: active ? 1000 : 0,
        icon: getDrawingPointIcon(point.documentCount)
      }).addTo(group);
      const element = item.getElement();
      element.classList.add('drawing-pin');
      element.classList.toggle('active', active);
      element.setAttribute('aria-label', point.label);
      if (active && !draft && panelRef.current)
        panelObserver.current = keepMarkerVisible(
          map,
          element,
          panelRef.current
        );
      if (point.documentCount > 0) {
        element.dataset.documentCount = point.documentCount;
        element.setAttribute(
          'aria-description',
          `${formatMessage({ id: 'Documents' })} (${point.documentCount})`
        );
      }
      if (active && draft) setMovingMarker(item);
      if (draggable) {
        item.on('dragend', () => {
          const next = toDrawingPosition(item.getLatLng(), width, height);
          if (next) onMove(next);
          else item.setLatLng(pos);
        });
      } else if (point.pointId && onSelect) {
        item.on('click', () => onSelect(point.pointId));
      }
    };
    if (!hidden)
      points.forEach(p => {
        if (p.pointId !== draft?.pointId)
          pin(p, p.pointId === selectedId && !draft);
      });
    if (draft) pin(draft, true, Boolean(onMove));
    const click = event => {
      const position = toDrawingPosition(event.latlng, width, height);
      if (position) onMove(position);
    };
    if (onMove) map.on('click', click);
    return () => {
      if (draft) setMovingMarker(null);
      panelObserver.current?.disconnect();
      panelObserver.current = null;
      map.off('click', click);
      group.remove();
    };
  }, [
    map,
    width,
    height,
    points,
    selectedId,
    panelRef,
    onSelect,
    hidden,
    draft,
    onMove,
    formatMessage
  ]);
  useEffect(() => {
    if (isPanelVisible) panelObserver.current?.checkPendingResize();
  }, [isPanelVisible]);
  return movingMarker;
};
