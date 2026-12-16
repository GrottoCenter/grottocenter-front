import { shortestAngleDelta } from './compass';

const POSITION_UNAVAILABLE = 2;

// GeolocationPositionError code → semantic i18n key.
const GEO_ERROR_MESSAGES = {
  1: 'location.error.denied',
  [POSITION_UNAVAILABLE]: 'location.error.unavailable',
  3: 'location.error.timeout'
};

export const getGeolocationErrorMessageId = code => {
  if (code === null || code === undefined) return null;
  return Object.hasOwn(GEO_ERROR_MESSAGES, code)
    ? GEO_ERROR_MESSAGES[code]
    : GEO_ERROR_MESSAGES[POSITION_UNAVAILABLE];
};

export const REFRESH_MS = 15000;
export const EXPIRED_MS = 30000;
export const CLOCK_TOLERANCE_MS = 1000;
const MIN_COURSE_SPEED = 0.8;

export const isValidPosition = ({ timestamp, coords }) =>
  Number.isFinite(timestamp) &&
  Number.isFinite(coords?.latitude) &&
  Math.abs(coords.latitude) <= 90 &&
  Number.isFinite(coords.longitude) &&
  Math.abs(coords.longitude) <= 180 &&
  Number.isFinite(coords.accuracy) &&
  coords.accuracy >= 0;

export const hasClockJump = (before, after) =>
  Math.abs(before - after) > CLOCK_TOLERANCE_MS;

// The provider reports wall time. Compare raw timestamps only while the
// relationship between wall and monotonic clocks is stable.
export const readFix = (position, previous, now, wallTime) => {
  if (!isValidPosition(position)) return null;
  const { timestamp, coords } = position;
  const { latitude, longitude, accuracy, heading, speed } = coords;
  const offset = wallTime - now;
  const changed = previous && hasClockJump(previous.offset, offset);
  const repeated = timestamp === previous?.timestamp;

  if (previous && !changed && timestamp < previous.timestamp) return null;
  // After a rollback, queued fixes from the old clock can arrive even after
  // the first good fix. Guard against future dates until wall time catches up.
  let rollbackUntil = previous?.rollbackUntil ?? 0;
  if (changed && offset < previous.offset)
    rollbackUntil = Math.max(rollbackUntil, previous.offset + now);
  if (wallTime < rollbackUntil && timestamp > wallTime + CLOCK_TOLERANCE_MS)
    return null;
  // A replay from before a clock correction must never set the ordering
  // floor for the new clock. Keep the old fix for display until reacquired.
  if (changed && (repeated || wallTime - timestamp >= REFRESH_MS)) return null;
  const acquiredAt = repeated
    ? previous.acquiredAt
    : Math.min(
        timestamp - (previous && !changed ? previous.offset : offset),
        now
      );

  const gpsHeading =
    Number.isFinite(heading) && heading >= 0 && heading < 360 ? heading : null;
  // A single course can be noise as the walker starts or stops. Require
  // agreement across two distinct, recent measurements in the same epoch.
  const hasCourse =
    gpsHeading !== null &&
    previous?.gpsHeading != null &&
    !changed &&
    !repeated &&
    acquiredAt - previous.acquiredAt < REFRESH_MS &&
    Number.isFinite(speed) &&
    speed >= MIN_COURSE_SPEED &&
    previous.speed >= MIN_COURSE_SPEED &&
    Math.abs(shortestAngleDelta(previous.gpsHeading, gpsHeading)) <= 30;

  return {
    location: { lat: latitude, lng: longitude },
    accuracy,
    timestamp,
    gpsHeading,
    course: hasCourse ? gpsHeading : null,
    speed: Number.isFinite(speed) && speed >= 0 ? speed : null,
    acquiredAt,
    rollbackUntil,
    offset: previous && !changed ? previous.offset : offset
  };
};

// Include elapsed sleep on systems whose monotonic clock pauses. After a
// backward edit we cannot reliably label the age until a new reading arrives.
export const fixAge = (fix, now, wallTime) => {
  const jump = wallTime - now - fix.offset;
  if (jump < -CLOCK_TOLERANCE_MS) return Infinity;
  return now - fix.acquiredAt + (jump > CLOCK_TOLERANCE_MS ? jump : 0);
};
