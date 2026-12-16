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
suspends guidance until reacquisition. Until wall time catches up with
the old clock, timestamps more than one second ahead are rejected, including
after a fresh measurement has arrived.

For 30 seconds the marker keeps its accuracy circle and guidance stays active,
including during a refresh. After that the dot turns grey and the map pauses
recentering and waypoint guidance. The next fresh measurement restores them
automatically in the selected mode. A detached camera stays detached.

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
  120 seconds between starts. A recent fix with a new timestamp resets this
  schedule even when the coordinates have not changed.
- Navigation replaces a silent watch after 30 seconds. A new watch timestamp
  defers replacement even if clock skew makes the reading appear old. A fresh
  probe also defers replacement if its location is within the combined accuracy
  radii of the probe and the last watch fix.
- Until the first reading, successive watch attempts get 60, 120, then up to
  240 seconds. After a reading, replacements during a sustained outage are
  spaced by 60 seconds. A probe in progress gets its acquisition timeout first.
  A hung probe retains its lock across subscriptions. Obsolete callbacks
  cannot publish results.
- Recovery pauses while hidden or waiting for the initial permission decision.
  A temporary grant can still appear as `prompt`. A successful position during
  this session permits recovery in that case. Losing a known grant ends the
  session. A stale or persisted foreground return can rearm a working watch
  once across paired visibility and page restoration events.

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
Android Firefox/Home Screen, Android Chrome/PWA/TWA and iOS Safari/Home Screen.
Check a cold start with mobile data disabled and reduced sky visibility,
including an initial acquisition that takes longer than a minute.

See [W3C Geolocation](https://www.w3.org/TR/geolocation/#request-a-position)
and the [Android wrapper](../../../../../../../twa/README.md).
