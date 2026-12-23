import { useRef, useCallback, useEffect } from 'react';

// Fire after a stationary touch, or on release for actions that require
// a user gesture (such as writing to the clipboard).
export const useLongPress = (
  onLongPress,
  { delay = 500, moveThreshold = 10, triggerOnRelease = false } = {}
) => {
  const pressRef = useRef(null);

  const cancel = useCallback(() => {
    clearTimeout(pressRef.current?.timer);
    pressRef.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const onTouchStart = ({ touches }) => {
    cancel();
    if (touches.length !== 1) return;
    const { clientX: x, clientY: y } = touches[0];
    const press = { position: { x, y }, time: Date.now() };
    pressRef.current = press;
    if (triggerOnRelease) return;
    press.timer = setTimeout(() => {
      if (pressRef.current === press) onLongPress(press.position);
    }, delay);
  };

  const onTouchMove = ({ touches }) => {
    if (touches.length !== 1) cancel();
    if (!pressRef.current) return;
    const { x, y } = pressRef.current.position;
    const { clientX, clientY } = touches[0];
    if (Math.hypot(clientX - x, clientY - y) > moveThreshold) cancel();
  };

  const onTouchEnd = event => {
    const press = pressRef.current;
    cancel();
    if (!triggerOnRelease || !press || Date.now() - press.time < delay) return;
    event.preventDefault(); // Suppress the follow-up click.
    onLongPress(press.position);
  };

  return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: cancel };
};
