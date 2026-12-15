import { useEffect, useState } from 'react';
import { readFix } from '@/utils/locationTracking';

const MAX_AGE_MS = 10000;

// One-shot initial framing. Continuous navigation lives in useLocationTracking.
const useGeolocation = ({
  enabled = true,
  enableHighAccuracy = false
} = {}) => {
  const [fix, setFix] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setFix(null);
    setError(null);
    if (!enabled) return undefined;
    if (!navigator.geolocation) {
      setError(2);
      return undefined;
    }
    let active = true;
    navigator.geolocation.getCurrentPosition(
      position => {
        if (!active) return;
        const now = performance.now();
        const next = readFix(position, null, now, Date.now());
        if (next && now - next.acquiredAt <= MAX_AGE_MS) setFix(next);
        else setError(2);
      },
      failure => {
        if (active) setError(failure.code);
      },
      { enableHighAccuracy, timeout: 10000, maximumAge: MAX_AGE_MS }
    );
    return () => {
      active = false;
    };
  }, [enabled, enableHighAccuracy]);

  return {
    location: fix?.location ?? null,
    hasLocation: !!fix,
    accuracy: fix?.accuracy ?? null,
    timestamp: fix?.timestamp ?? null,
    gpsHeading: fix?.gpsHeading ?? null,
    speed: fix?.speed ?? null,
    error
  };
};

export default useGeolocation;
