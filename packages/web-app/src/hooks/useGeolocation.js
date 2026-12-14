import { useEffect, useMemo, useRef, useState } from 'react';
import useGeolocationPermission from './useGeolocationPermission';

// WebIDL unsigned long: avoid Infinity coercion in older implementations.
const NO_TIMEOUT = 0xffffffff;
const WATCHDOG_INTERVAL_MS = 5000;
const STALE_AFTER_MS = 15000;
const RECOVERY_TIMEOUT_MS = 10000;
const MAX_RECOVERY_DELAY_MS = 120000;
const CLOCK_TOLERANCE_MS = 1000;

// See ../components/common/Maps/common/README.md for the GPS strategy and limits.
const useGeolocation = ({
  watch = false,
  enabled = true,
  enableHighAccuracy = false
} = {}) => {
  const [fix, setFix] = useState(null);
  const [error, setError] = useState(null);
  const lastAcquiredAtRef = useRef(null);
  const lastTimestampRef = useRef(null);
  const clockOffsetRef = useRef(null);
  const hasLocationRef = useRef(false);
  // getCurrentPosition cannot be cancelled. Keep its lock across subscriptions
  // until it settles, even when its callback can no longer update this hook.
  const recoveryRef = useRef(null);
  const lastRecoveryAtRef = useRef(null);
  const recoveryDelayRef = useRef(STALE_AFTER_MS);
  const permission = useGeolocationPermission();
  const needsUserGesture = permission === 'prompt' || permission === 'denied';
  const needsUserGestureRef = useRef(needsUserGesture);

  // Update the recovery gate without rebuilding the watch on permission changes.
  useEffect(() => {
    needsUserGestureRef.current = needsUserGesture;
  }, [needsUserGesture]);

  // The subscription effect depends on this object: keep its identity stable
  // across renders so position updates do not create new subscriptions.
  const options = useMemo(
    () => ({
      enableHighAccuracy,
      timeout: watch ? NO_TIMEOUT : RECOVERY_TIMEOUT_MS,
      maximumAge: watch ? 0 : 10000
    }),
    [watch, enableHighAccuracy]
  );

  // A new activation drops the old position; a resume or options change does not.
  useEffect(() => {
    if (!enabled) return;
    setError(null);
    setFix(null);
    lastAcquiredAtRef.current = null;
    lastTimestampRef.current = null;
    clockOffsetRef.current = null;
    hasLocationRef.current = false;
    lastRecoveryAtRef.current = null;
    recoveryDelayRef.current = STALE_AFTER_MS;
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !navigator.geolocation) return undefined;
    const { geolocation } = navigator;
    const startedAt = performance.now();
    const startedClockOffset = Date.now() - startedAt;
    let isActive = true;
    let generation = 0;
    let watchId = null;
    let hasResumed = false;
    let hasHandledClockJump = false;
    let resumeClockOffset = null;

    const isCurrent = expectedGeneration =>
      isActive && generation === expectedGeneration;

    const onPosition = position => {
      const { timestamp } = position;
      if (!Number.isFinite(timestamp)) return;
      const now = performance.now();
      const wallTime = Date.now();
      // Map acquisition timestamps onto a monotonic timeline. Rebase the
      // offset only on a clock discontinuity, preserving equal timestamps.
      const offset = wallTime - now;
      const hasClockChanged =
        clockOffsetRef.current !== null &&
        Math.abs(offset - clockOffsetRef.current) > CLOCK_TOLERANCE_MS;
      if (clockOffsetRef.current === null || hasClockChanged) {
        clockOffsetRef.current = offset;
        resumeClockOffset = null;
      }
      // Clamp provider clock skew without making repeated timestamps fresh.
      const acquiredAt =
        !hasClockChanged && timestamp === lastTimestampRef.current
          ? lastAcquiredAtRef.current
          : Math.min(timestamp - clockOffsetRef.current, now);
      // Watch and probe responses can arrive out of order. Equal timestamps
      // remain valid because millisecond resolution does not guarantee uniqueness.
      if (
        (!hasClockChanged &&
          lastTimestampRef.current !== null &&
          timestamp < lastTimestampRef.current) ||
        (lastAcquiredAtRef.current !== null &&
          acquiredAt < lastAcquiredAtRef.current)
      ) {
        return;
      }
      // Only a recent, advancing fix resets retries; a successful API response
      // with old or repeated data does not demonstrate refreshed tracking.
      if (
        (lastAcquiredAtRef.current === null ||
          acquiredAt > lastAcquiredAtRef.current) &&
        now - acquiredAt < STALE_AFTER_MS
      ) {
        recoveryDelayRef.current = STALE_AFTER_MS;
      }
      const { latitude, longitude, accuracy, heading, speed } = position.coords;
      lastAcquiredAtRef.current = acquiredAt;
      lastTimestampRef.current = timestamp;
      hasLocationRef.current = true;
      setFix({
        // Stable between fixes: follow consumers depend on this reference.
        location: { lat: latitude, lng: longitude },
        accuracy,
        timestamp,
        gpsHeading: Number.isFinite(heading) ? heading : null,
        speed: Number.isFinite(speed) ? speed : null
      });
      setError(null);
    };

    const onError = positionError => {
      // Keep the last known position through transient acquisition failures.
      if (positionError.code !== 1 && hasLocationRef.current) return;
      setError(positionError.code);
    };

    if (!watch) {
      geolocation.getCurrentPosition(
        position => {
          if (isActive) onPosition(position);
        },
        positionError => {
          if (isActive) onError(positionError);
        },
        options
      );
      return () => {
        isActive = false;
      };
    }

    const startWatch = () => {
      generation += 1;
      const expectedGeneration = generation;
      if (watchId !== null) geolocation.clearWatch(watchId);
      watchId = geolocation.watchPosition(
        position => {
          if (isCurrent(expectedGeneration)) onPosition(position);
        },
        positionError => {
          if (isCurrent(expectedGeneration)) onError(positionError);
        },
        options
      );
    };

    const fixAge = () =>
      performance.now() - (lastAcquiredAtRef.current ?? startedAt);
    const canRecover = () =>
      document.visibilityState === 'visible' && !needsUserGestureRef.current;

    const requestRecovery = () => {
      const now = performance.now();
      if (
        !canRecover() ||
        recoveryRef.current ||
        (lastRecoveryAtRef.current !== null &&
          now - lastRecoveryAtRef.current < recoveryDelayRef.current)
      ) {
        return;
      }
      const request = {};
      const expectedGeneration = generation;
      const expectedClockOffset = clockOffsetRef.current;
      recoveryRef.current = request;
      lastRecoveryAtRef.current = now;
      // Space further attempts while no fresh fix arrives, even at rest.
      // The watch remains subscribed and can deliver movement at any time.
      recoveryDelayRef.current = Math.min(
        recoveryDelayRef.current * 2,
        MAX_RECOVERY_DELAY_MS
      );
      const finish = () => {
        if (recoveryRef.current !== request) return false;
        // Even an obsolete request must release its lock when it settles;
        // only the current watch generation may publish its result.
        recoveryRef.current = null;
        return isCurrent(expectedGeneration);
      };
      geolocation.getCurrentPosition(
        position => {
          // A probe started before a clock rebase has ambiguous acquisition order.
          if (finish() && clockOffsetRef.current === expectedClockOffset) {
            onPosition(position);
          }
        },
        positionError => {
          // A failed probe does not end the watch; permission errors still matter.
          if (finish() && positionError.code === 1) onError(positionError);
        },
        { ...options, timeout: RECOVERY_TIMEOUT_MS, maximumAge: 0 }
      );
    };

    // A foreground/bfcache return is an opportunity to re-arm an existing
    // position's watch, not proof that it died. Do not interrupt a first fix.
    const resume = persisted => {
      if (!canRecover()) return;
      // Some platforms pause the monotonic clock during sleep. An offset jump
      // is a recovery opportunity, not proof of sleep rather than a clock edit.
      const offset = Date.now() - performance.now();
      const hasClockJump =
        Math.abs(
          offset -
            (resumeClockOffset ?? clockOffsetRef.current ?? startedClockOffset)
        ) > CLOCK_TOLERANCE_MS;
      // Consume the observed jump even when neither acquisition delivers a fix.
      // Keep the position clock separate so callback ordering stays unchanged.
      resumeClockOffset = offset;
      const isStale = fixAge() >= STALE_AFTER_MS || hasClockJump;
      if (hasClockJump && !hasHandledClockJump) {
        hasHandledClockJump = true;
        // A paused monotonic clock must not postpone recovery after sleep.
        // Preserve the native lock and retry ladder; satisfy only this wait.
        lastRecoveryAtRef.current = null;
      }
      if (hasLocationRef.current && (persisted || isStale) && !hasResumed) {
        hasResumed = true;
        startWatch();
      }
      if (isStale) requestRecovery();
    };
    // Both foreground signals can describe the same return. Keep the first
    // restart's recovery valid until the next hidden/pagehide transition.
    const resetResume = () => {
      hasResumed = false;
      hasHandledClockJump = false;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') resume(false);
      else resetResume();
    };
    const onPageShow = event => {
      if (event.persisted) resume(true);
    };

    startWatch();
    const intervalId = setInterval(() => {
      // Silence is normal for a stationary device: request a fresh fix, but do
      // not repeatedly rebuild a subscription based on silence or accuracy.
      if (fixAge() >= STALE_AFTER_MS) requestRecovery();
    }, WATCHDOG_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', resetResume);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      isActive = false;
      geolocation.clearWatch(watchId);
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', resetResume);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [enabled, watch, options]);

  return useMemo(
    () => ({
      location: fix?.location ?? null,
      hasLocation: fix !== null,
      accuracy: fix?.accuracy ?? null,
      timestamp: fix?.timestamp ?? null,
      gpsHeading: fix?.gpsHeading ?? null,
      speed: fix?.speed ?? null,
      error
    }),
    [fix, error]
  );
};

export default useGeolocation;
