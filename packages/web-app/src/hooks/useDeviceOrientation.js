import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeHeading, shortestAngleDelta } from '../utils/compass';

// Hard rate limit (ms) between two heading updates, plus the minimum angular
// change (degrees) required to emit a new value. The sensor fires at ~60Hz;
// each emitted value triggers a full map rotation redraw, so we cap the rate
// AND drop sub-threshold jitter to keep the map responsive.
const THROTTLE_MS = 120;
const MIN_DELTA_DEG = 2;
// If no valid heading is received within this delay after starting, we consider
// the device has no usable compass (e.g. a desktop that exposes the API but has
// no sensor) and surface an 'unavailable' error instead of silently doing nothing.
const NO_DATA_TIMEOUT_MS = 2500;
const HEADING_EXPIRY_MS = 10000;

// The compass only makes sense on a device with an orientation sensor: a phone
// or tablet. Desktops expose DeviceOrientationEvent but never fire it, so we
// gate on a touch / coarse pointer. DevTools device emulation sets these too,
// so the button stays visible (and testable via the Sensors panel) there.
const detectSupport = () => {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return false;
  }
  return (
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches)
  );
};

// Angle (deg) the browser viewport is rotated relative to the device's natural
// orientation. Needed to convert a device-relative heading into a screen-relative
// one, otherwise the compass is off by 90° in landscape.
const getScreenAngle = () => {
  if (typeof window === 'undefined') return 0;
  const orientation = window.screen && window.screen.orientation;
  if (orientation && typeof orientation.angle === 'number')
    return orientation.angle;
  if (typeof window.orientation === 'number') return window.orientation;
  return 0;
};

// iOS 13+ gates the Device Orientation API behind an explicit user-gesture
// permission prompt exposed as DeviceOrientationEvent.requestPermission().
const needsPermissionRequest = () =>
  typeof DeviceOrientationEvent !== 'undefined' &&
  typeof DeviceOrientationEvent.requestPermission === 'function';

const useDeviceOrientation = () => {
  const [isSupported] = useState(detectSupport);
  const [heading, setHeading] = useState(null);
  // null | 'denied' | 'unavailable'
  const [error, setError] = useState(null);

  const sessionRef = useRef(0);
  const unsubscribe = useRef(null);
  const disconnect = useCallback(() => {
    sessionRef.current += 1;
    unsubscribe.current?.();
    unsubscribe.current = null;
  }, []);

  useEffect(() => disconnect, [disconnect]);

  const stop = useCallback(() => {
    disconnect();
    setError(null);
    setHeading(null);
  }, [disconnect]);

  const start = useCallback(async () => {
    if (!isSupported) return false;
    stop();
    const session = sessionRef.current;
    if (needsPermissionRequest()) {
      try {
        const result = await DeviceOrientationEvent.requestPermission();
        if (sessionRef.current !== session) return false;
        if (result !== 'granted') {
          setError('denied');
          return false;
        }
      } catch {
        if (sessionRef.current === session) setError('denied');
        return false;
      }
    }

    let lastHeading = null;
    let lastEmit = 0;
    let lastReading = null;
    let hasSensor = false;
    let timer;

    // One timeout per session. A steady stream of sensor events updates
    // lastReading without creating a new timer at sensor frequency.
    const checkHeading = () => {
      if (document.hidden) return;
      if (lastReading === null) {
        disconnect();
        setError('unavailable');
        return;
      }
      const remaining = HEADING_EXPIRY_MS - (performance.now() - lastReading);
      if (remaining > 0) {
        timer = setTimeout(checkHeading, remaining);
        return;
      }
      lastHeading = null;
      lastReading = null;
      setHeading(null);
    };

    const handleOrientation = event => {
      if (document.hidden) return;
      const next = computeHeading(event, getScreenAngle());
      if (!Number.isFinite(next)) return;
      const now = performance.now();
      if (lastReading === null) {
        hasSensor = true;
        clearTimeout(timer);
        timer = setTimeout(checkHeading, HEADING_EXPIRY_MS);
      }
      lastReading = now;
      if (
        lastHeading !== null &&
        (now - lastEmit < THROTTLE_MS ||
          Math.abs(shortestAngleDelta(lastHeading, next)) < MIN_DELTA_DEG)
      )
        return;
      lastEmit = now;
      lastHeading = next;
      setHeading(Math.round(next));
    };

    const onVisibility = () => {
      clearTimeout(timer);
      lastHeading = null;
      setHeading(null);
      if (document.hidden) return;
      // Only test for a missing sensor if it has never delivered a reading.
      // Keep listening to a known sensor even after a long interruption.
      if (!hasSensor) timer = setTimeout(checkHeading, NO_DATA_TIMEOUT_MS);
      lastReading = null;
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener(
      'deviceorientationabsolute',
      handleOrientation,
      true
    );
    window.addEventListener('deviceorientation', handleOrientation, true);
    unsubscribe.current = () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(
        'deviceorientationabsolute',
        handleOrientation,
        true
      );
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
    onVisibility();
    return true;
  }, [isSupported, stop, disconnect]);

  // needsPermissionRequest() is a pure feature detect (iOS gate) — stable for
  // the life of the tab, safe to compute once.
  const needsPermission = useMemo(() => needsPermissionRequest(), []);

  // Memoise so the return object keeps a stable reference across renders where
  // nothing observable changed. Consumers of the shared MapLocationContext
  // spread this object into their context value, so an unstable reference here
  // would fan out re-renders to every useDeviceHeading() consumer on every
  // position tick from the geolocation watch.
  return useMemo(
    () => ({ heading, isSupported, error, start, stop, needsPermission }),
    [heading, isSupported, error, start, stop, needsPermission]
  );
};

export default useDeviceOrientation;
