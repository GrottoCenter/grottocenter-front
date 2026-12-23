import { useEffect } from 'react';
import { toDrawingPosition } from '@/utils/topography';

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
