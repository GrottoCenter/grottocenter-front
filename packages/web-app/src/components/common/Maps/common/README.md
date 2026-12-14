# Map GPS strategy

This document describes browser location tracking, recovery, map following and
precise coordinate placement. "GPS" is convenient shorthand: the Web Geolocation
API does not identify or let us select the physical location source.

Navigation is intended for the foreground only. Background tracking and
screen-off route recording are not requirements; the TWA does not provide a
native background location service.

## Ownership and data flow

```text
navigator.geolocation.watchPosition / getCurrentPosition
  -> useGeolocation
  -> MapLocationProvider
     -> UserLocationMarker: position, accuracy circle, direction cone
     -> LocationControl: follow/recenter and compass modes
     -> waypoint navigation: distance and straight-line guidance
```

- [`useGeolocation`](../../../../hooks/useGeolocation.js) owns acquisition,
  chronological acceptance, recovery, subscriptions and their cleanup.
- [`MapLocationProvider`](MapLocationContext.jsx) shares one navigation watch per
  map. `LocationControl` is currently the only production caller of
  `useRequestUserLocation`; marker and waypoint consumers only read its position.
- Location and device heading have separate contexts. Heading requests have
  several consumers and share one orientation subscription.
- [`MapContainer`](MapContainer.jsx) owns the provider. Embedded-map controls
  unmount outside fullscreen; the provider can remain mounted.
- [`Map`](../../../../pages/Map.jsx) also uses a separate, non-watching position
  request for initial framing, only with already-granted permission and no URL or
  saved map target. It is not the live navigation source.

## Acquisition options

| Mode              | High accuracy     | Timeout                           | Maximum cached age |
| ----------------- | ----------------- | --------------------------------- | ------------------ |
| Default one-shot  | `false`           | 10 seconds                        | 10 seconds         |
| Shared map watch  | `true`            | `0xffffffff` ms (about 49.7 days) | 0                  |
| Recovery one-shot | Same as the watch | 10 seconds                        | 0                  |

`enableHighAccuracy` is a hint, not a guarantee of GPS or a minimum accuracy.
An accuracy radius does not distinguish satellite, Wi-Fi or cellular positioning.
`maximumAge: 0` requests an uncached acquisition; it does not serialize requests
or guarantee continuous updates.

The watch has no practical acquisition timeout: a slow acquisition should not
manufacture repeated timeout errors. The numeric maximum avoids `Infinity`
conversion issues. A finite one-shot timeout bounds acquisition, but the browser
can wait for visibility or permission outside that timeout. It is not a
wall-clock guarantee that a hidden page's request will settle within 10 seconds.

## Position acceptance and session boundaries

Coordinates, accuracy, acquisition timestamp, course and speed are stored as one
fix. `location` is `null` until a position arrives; there is no synthetic `(0, 0)`
location. Course and speed are normalized to a finite number or `null`.

Watch and recovery successes use the same acceptance function:

1. Ignore callbacks from a cleaned-up subscription or an earlier watch generation.
2. Require a finite `GeolocationPosition.timestamp`. A timestamp ahead of the
   device clock is not grounds for discarding a position.
3. Ignore acquisitions older than the last accepted fix on the normalized timeline
   or, within the same clock epoch, with an older raw provider timestamp.
4. Accept equal acquisition times, because millisecond resolution does not
   guarantee uniqueness, and replace the complete fix.

Acquisition timestamps are mapped onto the `performance.now()` timeline using
the offset between the wall and monotonic clocks. An offset change greater than
one second rebases subsequent timestamps without changing the accepted fix's
monotonic acquisition time. Future acquisitions are clamped to their receipt time,
but raw timestamp ordering still rejects older future-dated responses. Repeated
timestamps preserve their original acquisition age rather than becoming fresh
on each callback. This allows fresh movement after a wall-clock jump. A probe
started before an accepted fix rebases the clock cannot publish afterwards:
its acquisition chronology is ambiguous across that boundary.
The one-second tolerance avoids treating
clock rounding or small sampling differences as a discontinuity; it is not a
location-accuracy threshold. The exposed `timestamp` remains the browser's raw
acquisition timestamp and may decrease after a backward clock adjustment.

Chronology applies across watch restarts and option changes. Disabling and then
enabling the hook starts a fresh activation, clearing its fix, error and accepted
timestamp. A foreground restart preserves the existing fix while acquisition
continues. Unmounting invalidates callbacks and clears the watch, interval and
event listeners. One-shot callbacks are also invalidated on effect cleanup.

An older recovery response cannot overwrite a newer watch response. An obsolete
callback cannot update either position or error, even if its timestamp is newer.
`clearWatch` alone would not provide that isolation: in particular it cannot
cancel an outstanding `getCurrentPosition`.

We do **not** keep only the most accurate fix during navigation: doing so would
freeze a moving user's position whenever the next fix has worse accuracy. There
is no smoothing, map matching or implausible-jump filter in this layer.

## Recovery policy

There is one owner for the watch, timer, visibility events and callbacks; no React
resubscription counter or accuracy-dependent restart ladder.

### While visible

Every 5 seconds the hook checks acquisition age on the monotonic timeline. At
15 seconds without a fresh acquisition it requests a one-shot position. Before
any fix, age is measured from subscription start. Receiving the same old timestamp
repeatedly does not reset this clock. Recovery spacing also uses
`performance.now()`, so wall-clock jumps do not suppress or accelerate retries.

Recovery is **single-flight across the hook's subscriptions**. A pending native
request keeps its lock through a watch restart or options change; its obsolete
response is ignored, but settlement releases the lock. Without a recent,
advancing fix, the delay between starts increases to 30 seconds, then 60 seconds,
then stays at 120 seconds, including after immediate failures. A recent accepted
fix that advances the normalized acquisition time resets the delay to 15 seconds,
whether it comes from the watch or a recovery. Equal, rejected or stale
acquisitions do not reset it. A new activation resets the delay; watch restarts
and option changes preserve it. The 5-second timer determines when an eligible
attempt starts.

This bounded backoff reduces repeated requests when probes fail or do not return
fresh acquisitions, without relying on speed or claiming to detect motion.
Successful probes with advancing, recent timestamps reset the delay even while
stationary; they can still occur every 15 seconds. The watch remains subscribed.
The delays are a conservative product tradeoff, not a standard or a measured
battery optimization; after prolonged silence, the next probe can take up to
two minutes from the previous start, or longer if a native request remains pending.

The timer never reconstructs the watch merely because it is silent or because
accuracy crosses a threshold. `watchPosition` is not a heartbeat: a stationary
device may legitimately produce no updates.

### Returning to the foreground

- Hidden-page events and timer ticks do not initiate recovery.
- A visible return with a fix at least 15 seconds old re-arms the watch and attempts
  the same serialized recovery, subject to its existing backoff.
- An offset change greater than one second between wall and monotonic clocks also
  triggers that recovery path. This catches device sleep on platforms where
  `performance.now()` pauses, without waiting for another position callback.
  A manual clock change is indistinguishable from sleep here and can trigger
  the same best-effort recovery. Once per return, this path treats the existing
  backoff wait as satisfied, since its monotonic clock may also have paused.
  It does not reset the retry ladder or release an in-flight native request.
  If a request is pending, the watchdog can retry after it settles.
  Each eligible resume records its observed offset separately from position
  normalization. Later ordinary returns do not rediscover the same jump when
  acquisitions remain silent or fail; a new jump can trigger recovery again.
  A position clock rebase supersedes that resume reference. Ordinary returns
  still use monotonic age, so a genuinely stale fix may re-arm the watch,
  but recovery remains subject to backoff.
- A visible `pageshow` with `persisted: true` re-arms a watch that has a position,
  even if fresh. It requests recovery only if stale.
- A watch still waiting for its first fix is not reconstructed on either event;
  if stale, a one-shot recovery can run without interrupting that subscription.
- A recent ordinary foreground return leaves the subscription alone.
- `visibilitychange` and persisted `pageshow` share at most one reconstruction
  per return, so the second signal does not invalidate a recovery launched by the
  first. A hidden visibility transition or `pagehide` re-arms this guard for the
  next return, including bfcache cycles without visibility events. The clock-jump
  backoff override shares these cycle boundaries, so paired signals do not bypass
  backoff twice, even when the first probe fails immediately.

These are best-effort lifecycle heuristics, **not evidence of a dead watch**.
Distinct stale foreground returns can still cause restarts; this is not periodic
timer-driven escalation. An obsolete in-flight recovery can delay the
next probe until it settles. This trades prompt catch-up for avoiding concurrent
native requests that cannot be cancelled.

The lock is intentionally not expired by a JavaScript timer: expiration would
not cancel the native request and could accumulate overlapping acquisitions.
If a non-conforming provider never settles a request, further probes remain
blocked for this hook's lifetime; the independent watch can still deliver fixes.

## Permissions and errors

[`useGeolocationPermission`](../../../../hooks/useGeolocationPermission.js) queries
the Permissions API and observes changes without requesting access.

- The control auto-starts in `LOCATED` only for `granted` permission.
- Explicit activation can start acquisition while permission is `prompt`; the
  browser handles its prompt. A denied permission is reported without activation.
- Autonomous recovery and foreground restarts are blocked for `prompt` or `denied`.
- `unknown` preserves best-effort recovery when the Permissions API is unavailable
  or rejects the query. It is not equivalent to an authorization.
- Permission changes update the recovery gate without rebuilding the watch.

Watch errors before a first fix surface as codes 1 (denied), 2 (unavailable) or
3 (timeout). After a fix, transient errors 2/3 keep the last position without a
repeated toast; code 1 still surfaces. Recovery failures do not end the watch:
only code 1 surfaces from a failed probe.

`LocationControl` maps codes to localized notifications. A permission error
switches it off only when the permission is no longer reported as granted.
Temporary permission duration is browser-specific; a new watch is not assumed
to consume a grant or reset the physical GPS.

## Map behavior, heading and wake lock

| Control mode | Tracking              | Map follows               | Rotation                 |
| ------------ | --------------------- | ------------------------- | ------------------------ |
| `OFF`        | No requested tracking | No                        | North-up                 |
| `LOCATED`    | Yes                   | No                        | Current bearing retained |
| `FOLLOW`     | Yes                   | Yes                       | North-up                 |
| `COMPASS`    | Yes                   | Yes, with vertical offset | Heading-up               |

Dragging, opening a popup or an explicit `followdetach` event changes following
to `LOCATED`. This stops recentering, **not position updates**. The blue marker
continues to use `setLatLng` for each accepted fix. The accuracy circle is in
meters. Its cone prefers device orientation, falling back to course from location
when available; course is not a stationary compass.

The provider retains an acquired position's watch for 30 seconds after its last
requester disappears. Returning to embedded-map fullscreen can reuse it. Without
a fix, the watch stops immediately. `active` means consumers requested tracking;
it does not mean the provider is delivering fresh fixes or that hardware is active.

Screen wake lock is requested separately, only after deliberate control
activation, not on permission-based auto-start or during the keep-warm grace
period. [`useWakeLock`](../../../../hooks/useWakeLock.js) is best-effort and tries
again on foreground return. It keeps the screen readable when allowed; it does
not grant background location access.

## Precise coordinate placement is a different strategy

[`usePreciseGeolocation`](../../../../hooks/usePreciseGeolocation.js) starts from an
explicit gesture and watches for up to 60 seconds. It accepts only improvements
in accuracy, stops at a target radius of 3 meters, and exposes cancellation and
timeout. Its session identity also prevents late callbacks from publishing.

Keeping the best fix is appropriate for placing a coordinate while standing at
an entrance. It is inappropriate for following a moving person. The target is a
stopping condition, not a guarantee that the device will attain that precision.
This hook intentionally does not share the navigation recovery policy.

## Comparison with reference approaches

These are conventional API patterns, not a claim that all navigation applications
use the same implementation or that Google Maps' private behavior is known.

| Reference approach                                   | Grottocenter choice                                        | Critical assessment                                                                                                                                                                                                        |
| ---------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser watch with cleanup on stop                   | Shared map-scoped watch and session guards                 | Appropriate baseline; shared ownership avoids conflicting consumers. Guards also cover uncancellable requests.                                                                                                             |
| Pure event-driven browser tracking                   | Watch plus serialized one-shot probes with bounded backoff | May refresh a stale point in the foreground; retries become less frequent without fresh data. Stationary requests remain possible, and the delays trade recovery latency for less work rather than proving a battery gain. |
| Repeated polling or silence-based restart escalation | No timer-driven restarts; lifecycle-only re-arming         | Less subscription churn and fewer competing responses. Still cannot guarantee that a stalled provider resumes; foreground re-arming remains a heuristic.                                                                   |
| Last-known position with freshness feedback          | Last fix retained; acquisition timestamp exposed           | Chronological acceptance is safer than callback-receipt freshness. Age feedback is intentionally outside the current scope: `hasLocation` means a fix exists, not that tracking is healthy.                                |
| Best-accuracy capture for a stationary survey point  | Separate bounded placement hook                            | Correct separation; using this filter for navigation would suppress movement.                                                                                                                                              |
| Native Android fused-location updates                | Foreground browser API through the TWA                     | Appropriate for the foreground-only requirement. Installing the TWA does not add native request controls or guarantee background delivery; neither is required here.                                                       |

Remaining tradeoffs and non-goals:

- Acquisition timestamps are browser-reported wall-clock times, not independent
  sensor verification. Normalization handles wall-clock jumps when the provider
  timestamps follow that clock; it cannot repair arbitrary provider timestamps.
  Equal timestamps still permit ambiguity. Foreground recovery checks clock
  discontinuities because monotonic-clock advancement during device sleep is
  platform-dependent; it cannot distinguish sleep from a manual clock change.
- A recent timestamp with unchanged, incorrect coordinates passes acceptance.
  Neither timestamps nor high accuracy certify the user's true position.
- Retaining a last fix avoids a disappearing dot but can conceal stale tracking.
  No age indicator or diagnostic UI is planned in this scope.
- GPS and wake-lock request counts currently have one requester and could be
  simplified separately. Heading counts have multiple real consumers. Removing
  the keep-warm window would change embedded-map fullscreen behavior.
- No background route recording, native foreground service, sensor fusion,
  smoothing or location telemetry is implemented by this strategy.

## Verification and troubleshooting

From the repository root, run the focused unit/integration suites:

```bash
yarn test --run src/hooks/useGeolocation.unit.test.js src/hooks/useGeolocationPermission.unit.test.js src/hooks/usePreciseGeolocation.unit.test.js src/hooks/useWakeLock.unit.test.js src/components/common/Maps/common/LocationControl.test.jsx src/components/common/Maps/common/UserLocationMarker.test.jsx src/pages/Map.test.jsx
```

For real Leaflet marker/control behavior with simulated positions, start the
application in E2E mode, then run the committed Cypress suite in another terminal:

```bash
yarn start --mode e2e
yarn e2e:run --spec cypress/e2e/map-location-control.cy.js --browser electron
```

Unit cases cover ordering, repeated old timestamps, stale-session callbacks,
recovery overlap/backoff/reset, wall-clock jumps, future timestamps, first
acquisition, coordinated foreground/bfcache returns and permission gates.
Cypress covers movement, follow/compass behavior and rejection of an older fix.
Controlled callbacks do not reproduce a real Android provider or OS suspension.

The reported Galaxy A25 / Android 16 symptom is a frozen blue point that briefly
refreshes after visiting Google Maps. Frontend race conditions were reproducible;
their responsibility for that device incident has **not** been established.
Desktop Chromium geolocation emulation successfully moved the real marker in
normal tracking and follow scenarios; it did not reproduce a spontaneous freeze.

## References

- [W3C Geolocation: request a position and visibility](https://www.w3.org/TR/geolocation/#request-a-position)
- [W3C PositionOptions](https://www.w3.org/TR/geolocation/#position-options)
- [MDN watchPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition)
- [Android native location updates](https://developer.android.com/develop/sensors-and-location/location/request-updates)
- [Android background location constraints](https://developer.android.com/develop/sensors-and-location/location/background)
- [Grottocenter TWA architecture](../../../../../../../twa/README.md)
