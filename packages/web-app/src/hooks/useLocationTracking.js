import { useEffect, useMemo, useRef, useState } from 'react';
import { latLng } from 'leaflet';
import {
  EXPIRED_MS,
  REFRESH_MS,
  fixAge,
  hasClockJump,
  readFix
} from '@/utils/locationTracking';
import useGeolocationPermission from './useGeolocationPermission';

const WATCH_TIMEOUT = 0xffffffff;
const PROBE_TIMEOUT_MS = 10000;
const MAX_RETRY_MS = 120000;
const RESTART_INTERVAL_MS = 60000;
const MAX_COLD_START_MS = 240000;

const useLocationTracking = ({
  enabled = true,
  enableHighAccuracy = true
} = {}) => {
  const permission = useGeolocationPermission();
  // A first tap at prompt is valid. Losing a grant during this session
  // must release the sensors until the user starts a new session.
  const [hadGrant, setHadGrant] = useState(false);
  const permissionRevoked =
    permission === 'denied' || (hadGrant && permission === 'prompt');
  const active = enabled && !permissionRevoked;
  const [fix, setFix] = useState(null);
  const [error, setError] = useState(null);
  const [isStale, setIsStale] = useState(false);
  const latest = useRef(null);
  // A native one-shot cannot be cancelled, even when the subscription changes.
  const pending = useRef(null);
  const needsGesture = useRef(false);
  useEffect(() => {
    if (!enabled) setHadGrant(false);
    else if (permission === 'granted') setHadGrant(true);
    needsGesture.current = permission === 'prompt' || permission === 'denied';
  }, [enabled, permission]);

  useEffect(() => {
    setError(null);
    if (!active) {
      latest.current = null;
      setFix(null);
      setIsStale(false);
      return undefined;
    }
    const geo = navigator.geolocation;
    if (!geo) {
      setError(2);
      return undefined;
    }

    const options = { enableHighAccuracy, maximumAge: 0 };
    const started = performance.now();
    let offset = Date.now() - started;
    let generation = 0;
    let watchId = null;
    let resumed = false;
    let nextProbe = 0;
    let delay = REFRESH_MS;
    let restartAt;
    let coldStartMs = RESTART_INTERVAL_MS;
    let lastWatchFix = null;
    let lastWatchReceivedAt = started;
    let receivedPosition = false;

    // Some browsers still report prompt during a temporary grant. Only
    // recover in that case after this watch has actually delivered a fix.
    const canRecover = () => !needsGesture.current || receivedPosition;

    const updateAge = () => {
      const now = performance.now();
      const elapsed = latest.current
        ? fixAge(latest.current, now, Date.now())
        : now - started;
      setIsStale(elapsed >= EXPIRED_MS);
      return elapsed;
    };

    const accept = (position, fromWatch) => {
      const now = performance.now();
      const previous = latest.current;
      const next = readFix(position, previous, now, Date.now());
      if (!next) {
        updateAge();
        return;
      }
      receivedPosition = true;
      offset = next.offset;
      latest.current = next;
      setFix(next);
      setError(null);
      const age = updateAge();
      // An advancing watch timestamp confirms delivery even with clock skew.
      if (fromWatch && lastWatchFix?.timestamp !== next.timestamp) {
        lastWatchFix = next;
        lastWatchReceivedAt = now;
        restartAt = now + EXPIRED_MS;
      }
      if (age >= REFRESH_MS || previous?.timestamp === next.timestamp) return;
      delay = REFRESH_MS;
      nextProbe = 0;
      // A probe can confirm that the user is still in the same area. Measure
      // from the last watch fix so several small steps can reveal a stall.
      if (
        !fromWatch &&
        lastWatchFix &&
        latLng(lastWatchFix.location).distanceTo(next.location) <=
          lastWatchFix.accuracy + next.accuracy
      )
        restartAt = now + EXPIRED_MS;
    };

    const startWatch = () => {
      if (watchId !== null && !latest.current)
        coldStartMs = Math.min(coldStartMs * 2, MAX_COLD_START_MS);
      const interval = latest.current ? RESTART_INTERVAL_MS : coldStartMs;
      restartAt = performance.now() + interval;
      const current = ++generation;
      if (watchId !== null) geo.clearWatch(watchId);
      watchId = geo.watchPosition(
        position => {
          if (current === generation) accept(position, true);
        },
        ({ code }) => {
          if (current !== generation) return;
          if (code === 1) receivedPosition = false;
          if (code === 1 || !latest.current) setError(code);
        },
        { ...options, timeout: WATCH_TIMEOUT }
      );
    };

    const probe = () => {
      const now = performance.now();
      if (!enableHighAccuracy || pending.current || now < nextProbe) return;
      const current = generation;
      const clock = Date.now() - now;
      const request = { deadline: now + PROBE_TIMEOUT_MS };
      pending.current = request;
      delay = Math.min(delay * 2, MAX_RETRY_MS);
      nextProbe = now + delay;

      const finish = () => {
        if (pending.current !== request) return false;
        pending.current = null;
        return current === generation;
      };
      geo.getCurrentPosition(
        position => {
          // A first watch fix initializes chronology without invalidating
          // a newer probe. Only a genuine discontinuity separates epochs.
          if (finish() && !hasClockJump(clock, Date.now() - performance.now()))
            accept(position, false);
        },
        ({ code }) => {
          if (!finish() || code !== 1) return;
          receivedPosition = false;
          setError(code);
        },
        { ...options, timeout: PROBE_TIMEOUT_MS }
      );
    };

    const resume = persisted => {
      if (document.visibilityState !== 'visible') return;
      const now = performance.now();
      const currentOffset = Date.now() - now;
      const jumped = hasClockJump(offset, currentOffset);
      offset = currentOffset;
      const elapsed = updateAge();
      if (!canRecover()) return;
      if (jumped) nextProbe = 0;
      const needsWatch =
        persisted || jumped || now - lastWatchReceivedAt >= REFRESH_MS;
      if (latest.current && needsWatch && !resumed) {
        resumed = true;
        startWatch();
      }
      if (jumped || elapsed >= REFRESH_MS) probe();
    };

    const resetResume = () => {
      resumed = false;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') resume(false);
      else resetResume();
    };
    const onShow = event => {
      if (event.persisted) resume(true);
    };

    updateAge();
    startWatch();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const age = updateAge();
      if (!enableHighAccuracy) return;
      if (!canRecover()) {
        // Waiting for permission does not count towards a cold start.
        const interval = latest.current ? RESTART_INTERVAL_MS : coldStartMs;
        restartAt = performance.now() + interval;
        return;
      }

      // A one-shot may replay the cache or never settle. Re-arm the watch
      // independently, allowing a pending acquisition its normal timeout.
      const now = performance.now();
      if (
        now >= restartAt &&
        (!pending.current || now >= pending.current.deadline)
      )
        startWatch();
      if (age >= REFRESH_MS) probe();
    }, 1000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', resetResume);
    window.addEventListener('pageshow', onShow);
    return () => {
      generation += 1;
      geo.clearWatch(watchId);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', resetResume);
      window.removeEventListener('pageshow', onShow);
    };
  }, [active, enableHighAccuracy]);

  const hasLocation = active && !!fix;
  return useMemo(
    () => ({
      active,
      permission,
      permissionRevoked,
      error,
      hasLocation,
      location: hasLocation ? fix.location : null,
      accuracy: fix?.accuracy ?? null,
      timestamp: fix?.timestamp ?? null,
      course: fix?.course ?? null,
      isFresh: hasLocation && !isStale,
      isStale
    }),
    [active, permission, permissionRevoked, error, hasLocation, fix, isStale]
  );
};

export default useLocationTracking;
