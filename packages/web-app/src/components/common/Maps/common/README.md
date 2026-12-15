# Map location and walking navigation

The map follows the user while the document is visible. The same code runs
in the browser, the installed PWA and the Android TWA. No background tracking,
route recording or native recovery guarantee is implied.

## Ownership

`LocationControl` sets the mode in [MapLocationProvider](MapLocationContext.jsx).
The marker and waypoint read one shared [navigation subscription](../../../../hooks/useLocationTracking.js)
per map. A saved waypoint never requests permission. Leaving an embedded map's
fullscreen unmounts the control and stops tracking immediately.

| Mode     | Position                               | Camera                                   | Screen wake lock |
| -------- | -------------------------------------- | ---------------------------------------- | ---------------- |
| OFF      | None                                   | Free                                     | No               |
| LOCATED  | Standard accuracy on an existing grant | Free                                     | No               |
| FOLLOW   | High accuracy requested                | Follows, north up                        | Requested        |
| COMPASS  | High accuracy requested                | Follows, heading up with vertical offset | Requested        |
| DETACHED | High accuracy requested                | Free, previous bearing retained          | Requested        |

A tap enters FOLLOW. Another tap toggles COMPASS if available. A drag, entity
popup or `followdetach` frees the camera while keeping navigation active.
The separate stop button ends the subscription, clears guidance and releases
the screen. Losing a grant stops tracking even if the permission returns to
`prompt`. A new tap can request permission again. The screen lock is best
effort and is requested again when returning to the foreground.

The [orientation hook](../../../../hooks/useDeviceOrientation.js) uses absolute
orientation and screen rotation. Where permission requires a gesture, the
compass tap requests it. No initial reading within 2.5 seconds disables compass
mode. Later silence clears the heading after 10 seconds, with listeners kept
for recovery. Identical headings count as readings. The marker may fall back
to course over ground after two readings at least 0.8 m/s and within 30° of
each other. The waypoint arrow requires a device heading.

The camera ignores movement below two screen pixels. Between fresh readings
it waits for a second measurement with a distinct timestamp to confirm jumps
over 150 m beyond both accuracy radii.
This only affects automatic centering. The dot shows the reported coordinates.

## Freshness and guidance

[Position validation](../../../../utils/locationTracking.js) rejects invalid
coordinates, radii, timestamps and out-of-order results. A newer measurement
may be less accurate. A repeated date can refine the position without renewing
its age. Future provider times are capped at receipt for age calculations.
A wall/monotonic offset change over one second marks a discontinuity. Wall
time accounts for sleep when the monotonic timer pauses. A backward jump
shows an unknown age until reacquisition. Until wall time catches up with
the old clock, timestamps more than one second ahead are rejected, including
after a fresh measurement has arrived.

| Age since acquisition | Display                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------- |
| Under 15 s            | Live marker and accuracy circle. Follow and waypoint guidance available                               |
| 15–30 s               | Searching. Pause automatic recentering, direction cone, line and distance                             |
| 30 s or more          | Grey last position with age, or unavailable when there is no position. Tap retry to start a new watch |

Only the last-position label subscribes to the age clock. It counts seconds
for the first minute and whole minutes thereafter. An unknown age is exposed
as `null`. The shared position updates at the freshness thresholds.

A fresh fix whose accuracy radius reaches the target still gives a distance
estimate. The HUD explains the uncertainty and suppresses the precise bearing
and arrow. A stale fix never drives live guidance. Fresh timestamps at frozen
coordinates cannot reliably be distinguished from standing still.

## Recovery

- The watch requests `maximumAge: 0` and the maximum unsigned timeout. The
  browser controls actual sensor selection and delivery cadence.
- Only explicit navigation issues timed one-shot probes. The first is eligible
  after 15 seconds, including while awaiting an initial position. A probe has
  a 10-second acquisition timeout. Further attempts wait 30, 60 and at most
  120 seconds between starts. Repeated stationary successes space probes to
  25 seconds. A new watch reading restores the normal schedule.
- Silence alone keeps the watch intact. After two failed probes on a previously
  working subscription, one automatic rebuild is allowed until a fresh fix.
  An initial acquisition stays uninterrupted, with manual retry available.
- Hidden pages and known prompt/denied permissions suppress automatic recovery.
  Unknown permission on browsers without Permissions API support allows recovery
  once the user has requested navigation. An ordinary recent return leaves the
  watch alone. Stale or persisted returns may rearm a previously working watch,
  once across paired visibility and page restoration events.
- Obsolete callbacks cannot publish results. A one-shot cannot be cancelled.
  Its lock spans subscription changes until the callback settles. A browser
  that never calls back can block further probes, but manual retry can still
  replace the watch. A browser may share the same provider for both requests.

## Other uses

[One-shot framing](../../../../hooks/useGeolocation.js) is separate. The main
map requests it only on an existing grant with no explicit or saved target.
If the reported age exceeds the requested 10-second cache limit, the map
keeps its fallback view. A single reading cannot distinguish a slow clock
from an old cached location. This check does not stop the navigation watch.

[Entrance placement](../../../../hooks/usePreciseGeolocation.js) instead keeps
the best accuracy within a 60-second survey and stops at 3 m or better.
Ahead-of-device timestamps are allowed. A reading dated more than one second
before the survey needs a second, advancing timestamp whose elapsed time
matches the monotonic receipt interval within one second. Only the confirming
reading is eligible. A lone old reading or a repeated timestamp cannot finish
the survey, even if its reported accuracy is excellent. If a lone reading
dated five seconds before the survey remains unconfirmed at the 60-second
deadline, the form keeps its coordinates and accuracy, reports the timeout
and offers a retry. This avoids overwriting an entrance with a cached point.

## Verification

Run the geolocation, permission, orientation, marker, control, wake lock,
waypoint and placement tests with Vitest. For real Leaflet interactions run
`yarn start --mode e2e` and `yarn e2e:run --spec cypress/e2e/map-location-control.cy.js`.
Browser tests inject positions. Validate walking, stopping, loss of reception,
resuming after lock, permission changes and power consumption separately on
Android Chrome/PWA/TWA and iOS Safari/Home Screen. A desktop WebKit test
cannot establish iPhone sensor or permission behavior.

See [W3C Geolocation](https://www.w3.org/TR/geolocation/#request-a-position)
and the [Android wrapper](../../../../../../../twa/README.md).
