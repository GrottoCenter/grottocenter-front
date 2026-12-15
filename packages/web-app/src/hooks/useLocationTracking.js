import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

// Only the last-position label subscribes to the clock. Reuse the recovery
// timer and notify the label only when the displayed unit changes.
const createAgeLabel = () => {
  const listeners = new Set();
  let seconds = null;
  return {
    subscribe: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => seconds,
    update: elapsed => {
      const step = elapsed < 60000 ? 1 : 60;
      const next = Number.isFinite(elapsed)
        ? Math.floor(elapsed / (1000 * step)) * step
        : null;
      if (seconds === next) return;
      seconds = next;
      listeners.forEach(listener => listener());
    }
  };
};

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
  const [ageLabel] = useState(createAgeLabel);
  const [freshness, setFreshness] = useState('fresh');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt(n => n + 1), []);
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
      setFreshness('fresh');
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
    let failures = 0;
    let rebuilt = false;
    let wasStationary = false;

    const canRecover = () =>
      document.visibilityState === 'visible' && !needsGesture.current;

    const updateAge = () => {
      const now = performance.now();
      const elapsed = latest.current
        ? fixAge(latest.current, now, Date.now())
        : now - started;
      if (elapsed >= EXPIRED_MS) {
        if (latest.current) ageLabel.update(elapsed);
        setFreshness('stale');
      } else {
        setFreshness(elapsed >= REFRESH_MS ? 'updating' : 'fresh');
      }
      return elapsed;
    };

    const accept = (position, fromProbe = false) => {
      const now = performance.now();
      const previous = latest.current;
      const next = readFix(position, previous, now, Date.now());
      if (!next) {
        updateAge();
        return;
      }
      offset = next.offset;
      latest.current = next;
      setFix(next);
      setError(null);
      if (updateAge() >= REFRESH_MS || previous?.timestamp === next.timestamp)
        return;
      failures = 0;
      rebuilt = false;
      delay = REFRESH_MS;
      const stationary =
        fromProbe &&
        previous &&
        previous.location.lat === next.location.lat &&
        previous.location.lng === next.location.lng;
      nextProbe = stationary && wasStationary ? now + 25000 : 0;
      wasStationary = !!stationary;
    };

    const startWatch = () => {
      const current = ++generation;
      if (watchId !== null) geo.clearWatch(watchId);
      watchId = geo.watchPosition(
        position => {
          if (current === generation) accept(position);
        },
        ({ code }) => {
          if (current === generation && (code === 1 || !latest.current))
            setError(code);
        },
        { ...options, timeout: WATCH_TIMEOUT }
      );
    };

    const probe = () => {
      const now = performance.now();
      if (
        !enableHighAccuracy ||
        !canRecover() ||
        pending.current ||
        now < nextProbe
      )
        return;
      const current = generation;
      const clock = Date.now() - now;
      const request = {};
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
            accept(position, true);
        },
        ({ code }) => {
          if (!finish()) return;
          if (code === 1) {
            setError(code);
            return;
          }
          // Silence alone is normal at rest. Two failed acquisitions allow
          // one restart per outage, without interrupting an initial fix.
          if (!latest.current || updateAge() < REFRESH_MS || !canRecover())
            return;
          failures += 1;
          if (failures >= 2 && !rebuilt) {
            rebuilt = true;
            startWatch();
          }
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
        persisted ||
        jumped ||
        now - (latest.current?.acquiredAt ?? started) >= REFRESH_MS;
      if (latest.current && needsWatch && !resumed) {
        resumed = true;
        rebuilt = true;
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
      if (document.visibilityState === 'visible' && updateAge() >= REFRESH_MS)
        probe();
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
  }, [active, enableHighAccuracy, attempt, ageLabel]);

  const hasLocation = active && !!fix;
  return useMemo(
    () => ({
      active,
      permission,
      permissionRevoked,
      retry,
      error,
      hasLocation,
      location: hasLocation ? fix.location : null,
      accuracy: fix?.accuracy ?? null,
      timestamp: fix?.timestamp ?? null,
      course: fix?.course ?? null,
      isFresh: hasLocation && freshness === 'fresh',
      isUpdating: freshness !== 'fresh',
      isStale: freshness === 'stale',
      ageLabel
    }),
    [
      active,
      permission,
      permissionRevoked,
      retry,
      error,
      hasLocation,
      fix,
      freshness,
      ageLabel
    ]
  );
};

export default useLocationTracking;
