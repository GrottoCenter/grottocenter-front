import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { useIntl } from 'react-intl';
import {
  CircularProgress,
  IconButton,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import LocationDisabledIcon from '@mui/icons-material/LocationDisabled';
import RefreshIcon from '@mui/icons-material/Refresh';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import ExploreIcon from '@mui/icons-material/Explore';
import LocationSearchingIcon from '@mui/icons-material/LocationSearching';
import { useMap, useMapEvent } from 'react-leaflet';
import { headingToBearing } from '@/utils/compass';
import { followCenterYOffset } from '@/utils/geo';
import { useNotification } from '@/hooks';
import useContinuousAngle from '@/hooks/useContinuousAngle';
import { focusZoom } from '@/conf/config';
import CustomControl from './CustomControl';
import NorthResetControl from './NorthResetControl';
import useMapOverlayContainer from './useMapOverlayContainer';
import { useUserLocation, useDeviceHeading, MODE } from './MapLocationContext';
import {
  USER_LOCATION_COLOR,
  HEADING_UP_OFFSET_RATIO
} from './userLocationStyle';

// GeolocationPositionError code → semantic i18n key.
// 1 denied · 2 unavailable · 3 timeout.
const GEO_ERROR_MESSAGES = {
  1: 'location.error.denied',
  2: 'location.error.unavailable',
  3: 'location.error.timeout'
};

const COMPASS_ERROR_MESSAGES = {
  denied: 'compass.error.denied',
  unavailable: 'compass.error.unavailable'
};

const LastPosition = () => {
  const { formatMessage, formatRelativeTime } = useIntl();
  const { ageLabel } = useUserLocation();
  const seconds = useSyncExternalStore(
    ageLabel.subscribe,
    ageLabel.getSnapshot
  );
  let elapsed = formatMessage({ id: 'location.tracking.unknownAge' });
  if (seconds !== null) {
    elapsed =
      seconds < 60
        ? formatRelativeTime(-seconds, 'second', { style: 'short' })
        : formatRelativeTime(-seconds / 60, 'minute', { style: 'short' });
  }
  return formatMessage({ id: 'location.tracking.last' }, { elapsed });
};

const LocationControl = () => {
  const { formatMessage } = useIntl();
  const theme = useTheme();
  const map = useMap();
  const { onError: notifyError } = useNotification();
  const overlayContainer = useMapOverlayContainer();

  const {
    location,
    accuracy,
    timestamp,
    hasLocation,
    isFresh,
    isStale,
    isUpdating,
    error: geoError,
    permission,
    permissionRevoked,
    retry,
    mode,
    setMode,
    isNavigating
  } = useUserLocation();
  const {
    heading,
    isSupported: compassSupported,
    error: compassError,
    needsPermission,
    start: startCompass
  } = useDeviceHeading();

  const isLocated = mode === MODE.LOCATED || mode === MODE.DETACHED;

  const autoStartDoneRef = useRef(false);
  // Embedded maps mount this control only in fullscreen. Reset both parts
  // of auto-start when React tears down and replays the mount effects.
  useEffect(
    () => () => {
      autoStartDoneRef.current = false;
      setMode(MODE.OFF);
    },
    [setMode]
  );

  useEffect(() => {
    if (permissionRevoked) {
      setMode(MODE.OFF);
      return;
    }
    if (autoStartDoneRef.current || permission !== 'granted') return;
    autoStartDoneRef.current = true;
    setMode(MODE.LOCATED);
  }, [permission, permissionRevoked, setMode]);

  // Refs read by stable callbacks / effects without widening their deps.
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const locationRef = useRef(location);
  const previousFixRef = useRef(null);
  useEffect(() => {
    // Keep an isolated jump from taking the camera far off the walking route.
    // Compare successive fresh fixes, so a second nearby reading confirms
    // the move and the first fix after a signal loss is immediately usable.
    const previous = previousFixRef.current;
    // The watch and a one-shot request can deliver the same acquisition.
    if (isFresh && previous?.jumped && timestamp === previous.timestamp) return;
    const jumped =
      isFresh &&
      previous &&
      map.distance(previous.location, location) >
        150 + previous.accuracy + accuracy;
    previousFixRef.current = isFresh
      ? { location, accuracy, timestamp, jumped }
      : null;
    locationRef.current = isFresh && !jumped ? location : null;
  }, [map, location, accuracy, timestamp, isFresh]);
  // Zoom to apply on the next recenter (focusZoom on first activation, else keep).
  const pendingZoomRef = useRef(null);

  // Last bearing actually applied to the map, and its unwrapped counterpart for
  // the needle: CompassNeedle animates its transform, so it must be fed a
  // continuous angle or it spins the long way round whenever the bearing crosses
  // the 0/360 boundary. Going through the accumulator on EVERY path — including
  // resetNorth — is what keeps straightening the map from whipping the needle
  // back through a full turn.
  const [appliedBearing, setAppliedBearing] = useState(0);
  const needleBearing = useContinuousAngle(appliedBearing);
  const targetBearingRef = useRef(0);
  const zoomingRef = useRef(false);

  const canUseCompass =
    compassSupported &&
    compassError !== 'denied' &&
    compassError !== 'unavailable';

  // Recenter the map on the user, offset downwards in compass mode. Uses the
  // map's own rotation-aware container conversions, so the offset is correct
  // whatever the current bearing.
  const recenter = useCallback(
    (animate = true, skipSmallMoves = false) => {
      const loc = locationRef.current;
      if (!loc) return;
      const ratio =
        modeRef.current === MODE.COMPASS ? HEADING_UP_OFFSET_RATIO : 0.5;
      const userPoint = map.latLngToContainerPoint([loc.lat, loc.lng]);
      const yOff = followCenterYOffset(map.getSize().y, ratio);
      // Keep sub-pixel GPS noise from triggering a Leaflet moveend and
      // the associated viewport queries on every fix.
      if (
        skipSmallMoves &&
        Math.hypot(
          userPoint.x - map.getSize().x / 2,
          userPoint.y + yOff - map.getSize().y / 2
        ) < 2
      )
        return;
      const center = map.containerPointToLatLng([
        userPoint.x,
        userPoint.y + yOff
      ]);
      const zoom = pendingZoomRef.current ?? map.getZoom();
      pendingZoomRef.current = null;
      map.setView(center, zoom, { animate, duration: 0.25 });
    },
    [map]
  );

  // Apply a bearing to the map and advance the needle along the shortest path.
  const applyBearing = useCallback(
    target => {
      map.setBearing(target);
      setAppliedBearing(target);
      // Rotation pivots around the container centre; recenter so the user stays
      // fixed at the offset point instead of swinging around it.
      recenter(false);
    },
    [map, recenter]
  );

  const resetNorth = useCallback(() => {
    targetBearingRef.current = 0;
    // Through the accumulator, not a hard 0: after the user has turned around,
    // needleBearing sits at -350 (or -710) and assigning 0 outright made the
    // needle animate the whole way back. The accumulator lands on the nearest
    // equivalent of north instead, so it just settles.
    setAppliedBearing(0);
    if (typeof map.setBearing === 'function') map.setBearing(0);
  }, [map]);

  // Follow the heading while in compass mode (skip during zoom animations).
  useEffect(() => {
    if (mode !== MODE.COMPASS || heading === null) return;
    const target = headingToBearing(heading);
    targetBearingRef.current = target;
    if (!zoomingRef.current) applyBearing(target);
  }, [mode, heading, applyBearing]);

  // Follow (north-up) and off snap the map back to north. Detaching from compass
  // to 'located' keeps the current rotation frozen — the floating north-reset
  // control then offers to straighten it, like standard navigation apps.
  //
  // Declared BEFORE the recenter effect on purpose: setBearing pivots around the
  // container centre, and in compass mode the user sits well below it, so
  // straightening swings them away. Recentering afterwards computes the target
  // under the final bearing and puts them back; the reverse order recentered
  // towards a target computed for the old bearing, then rotated around a pivot
  // caught mid-animation — the map landed off and only the next fix fixed it.
  useEffect(() => {
    if (mode === MODE.FOLLOW || mode === MODE.OFF) resetNorth();
  }, [mode, resetNorth]);

  // Recenter on every position update while following.
  const recenteredModeRef = useRef(mode);
  useEffect(() => {
    const previous = recenteredModeRef.current;
    recenteredModeRef.current = isFresh ? mode : null;
    if (!isFresh || (mode !== MODE.FOLLOW && mode !== MODE.COMPASS)) return;
    // Entering or leaving compass mode changes the bearing and the offset ratio
    // in this very commit, and the rotation above is instantaneous. Recenter
    // unanimated so both land in the same frame and read as one motion, instead
    // of an instant straighten followed by a glide. Every other recenter — a new
    // fix, re-attaching after a pan — keeps its animation.
    const rotated =
      previous !== mode && (previous === MODE.COMPASS || mode === MODE.COMPASS);
    recenter(!rotated, previous === mode && pendingZoomRef.current === null);
  }, [location, mode, recenter, isFresh]);

  // Suspend bearing updates during zoom animations to avoid thrashing.
  useEffect(() => {
    const onZoomStart = () => {
      zoomingRef.current = true;
    };
    const onZoomEnd = () => {
      zoomingRef.current = false;
      if (modeRef.current === MODE.COMPASS) {
        applyBearing(targetBearingRef.current);
      }
    };
    map.on('zoomstart', onZoomStart);
    map.on('zoomend', onZoomEnd);
    return () => {
      map.off('zoomstart', onZoomStart);
      map.off('zoomend', onZoomEnd);
    };
  }, [map, applyBearing]);

  // Acting on the map content detaches follow/compass to DETACHED (the dot
  // stays, rotation stops, the bearing freezes). While following, every fix
  // recenters the map, so any view change the user asks for would otherwise be
  // undone within a second — detaching is what makes those interactions work.
  const detach = useCallback(
    () =>
      setMode(m =>
        m === MODE.FOLLOW || m === MODE.COMPASS ? MODE.DETACHED : m
      ),
    [setMode]
  );

  // dragstart: a manual pan. popupopen: every entity tap (entrance, network,
  // organization, massif, search result) goes through a popup. 'followdetach':
  // the explicit signal for affordances that move the map without a popup —
  // the off-screen waypoint badge, cluster dives, geocoding jumps.
  useMapEvent('dragstart', detach);
  useMapEvent('popupopen', detach);
  useMapEvent('followdetach', detach);

  // Let heavy layers (heatmaps) hide while the map is continuously rotating.
  useEffect(() => {
    map.fire('compassfollowchange', { following: mode === MODE.COMPASS });
  }, [map, mode]);

  // Surface geolocation failures as a toast — never a silent no-op. A denied
  // permission ends tracking; a transient error keeps the current mode.
  const notifiedGeoErrorRef = useRef(null);
  useEffect(() => {
    if (!geoError) {
      notifiedGeoErrorRef.current = null;
      return;
    }
    if (mode !== MODE.OFF && geoError !== notifiedGeoErrorRef.current) {
      notifiedGeoErrorRef.current = geoError;
      notifyError(
        formatMessage({
          id: GEO_ERROR_MESSAGES[geoError] || GEO_ERROR_MESSAGES[2]
        })
      );
      // PERMISSION_DENIED is only terminal when the permission really is gone.
      // Chrome reports code 1 for a dialog the user merely dismissed, and again
      // — without any dialog — once an origin is under its auto-embargo, so
      // treating every code 1 as final is what silently killed tracking and
      // made the dot vanish mid-session. Under a live grant it is a platform
      // hiccup: report it, keep tracking.
      if (geoError === 1 && permission !== 'granted') setMode(MODE.OFF);
    }
  }, [geoError, mode, permission, notifyError, formatMessage, setMode]);

  // A compass failure while heading-up drops back to north-up follow + a toast.
  useEffect(() => {
    if (mode === MODE.COMPASS && compassError) {
      notifyError(formatMessage({ id: COMPASS_ERROR_MESSAGES[compassError] }));
      setMode(MODE.FOLLOW);
    }
  }, [mode, compassError, notifyError, formatMessage, setMode]);

  const handleStop = () => {
    pendingZoomRef.current = null;
    setMode(MODE.OFF);
  };

  const shouldRetry = mode !== MODE.OFF && (isStale || !!geoError);
  const handleClick = () => {
    autoStartDoneRef.current = true;
    if (permission === 'denied') {
      notifyError(formatMessage({ id: GEO_ERROR_MESSAGES[1] }));
      return;
    }
    if (!isNavigating) {
      // Changing from browsing to navigation starts a high-accuracy watch.
      pendingZoomRef.current = map.getZoom() < focusZoom ? focusZoom : null;
      setMode(MODE.FOLLOW);
      return;
    }
    if (shouldRetry) {
      retry();
      setMode(MODE.FOLLOW);
      return;
    }
    if (mode === MODE.FOLLOW) {
      if (canUseCompass) {
        // iOS requires the compass request to happen inside a gesture.
        if (needsPermission) startCompass();
        setMode(MODE.COMPASS);
      } else recenter(true);
      return;
    }
    setMode(MODE.FOLLOW);
  };

  const normalizedBearing = ((needleBearing % 360) + 360) % 360;
  const showNorthButton =
    mode === MODE.COMPASS ||
    ((isLocated || mode === MODE.FOLLOW) && normalizedBearing !== 0);

  const handleNorthClick = () => {
    if (mode === MODE.COMPASS) {
      setMode(MODE.FOLLOW);
    } else {
      resetNorth();
    }
  };

  const isError = Boolean(geoError) && mode !== MODE.OFF;
  const isLocating = mode !== MODE.OFF && !hasLocation && !geoError;

  let icon;
  if (isError) {
    icon = <MyLocationIcon sx={{ fontSize: 26, color: 'white' }} />;
  } else if (isStale) {
    icon = <RefreshIcon sx={{ color: theme.palette.mapControlIcon }} />;
  } else if (isLocating) {
    icon = (
      <CircularProgress
        size={20}
        sx={{ color: theme.palette.mapControlIcon }}
      />
    );
  } else if (mode === MODE.COMPASS) {
    // The four modes must each be recognisable: the button's next action differs
    // in every one of them. Shape tells how far up the cycle we are (no fix →
    // fix → locked on the user), colour is reserved for the heading-up map.
    icon = <ExploreIcon sx={{ fontSize: 26, color: USER_LOCATION_COLOR }} />;
  } else if (mode === MODE.FOLLOW) {
    // Following north-up: the compass rose previews the step a tap gives, still
    // grey since the map is not rotated yet. Without a usable compass the cycle
    // ends here, so keep the tracking icon rather than advertise a dead end.
    icon = canUseCompass ? (
      <ExploreIcon sx={{ fontSize: 26, color: theme.palette.mapControlIcon }} />
    ) : (
      <MyLocationIcon sx={{ fontSize: 26, color: USER_LOCATION_COLOR }} />
    );
  } else if (isLocated) {
    icon = (
      <MyLocationIcon
        sx={{ fontSize: 26, color: theme.palette.mapControlIcon }}
      />
    );
  } else {
    icon = (
      <LocationSearchingIcon
        sx={{ fontSize: 26, color: theme.palette.mapControlIcon }}
      />
    );
  }

  // Each label announces what the *next* tap does, so it doubles as the
  // non-visual reading of the current mode.
  // 'Use my location' predates the semantic-key convention used below
  // ('location.error.denied', 'Compass mode', ...) — kept as-is to avoid an
  // unrelated i18n key churn; it already exists in every lang file.
  let tooltipId = 'Use my location';
  if (isError) {
    tooltipId = GEO_ERROR_MESSAGES[geoError] || GEO_ERROR_MESSAGES[2];
  } else if (isStale) {
    tooltipId = 'location.acquisition.retry';
  } else if (mode === MODE.COMPASS) {
    tooltipId = 'Reset to north';
  } else if (mode === MODE.FOLLOW) {
    tooltipId = canUseCompass ? 'Compass mode' : 'Recenter on your location';
  } else if (isLocated) {
    tooltipId = 'Recenter on your location';
  }
  const label = formatMessage({ id: tooltipId });
  const stopLabel = formatMessage({ id: 'location.tracking.stop' });
  let status = formatMessage({ id: 'location.acquisition.searching' });
  if (isStale && !hasLocation)
    status = formatMessage({ id: 'location.error.unavailable' });
  if (isStale && hasLocation) status = <LastPosition />;

  return (
    <>
      <CustomControl position="bottomright" useLeafletControl>
        <Tooltip
          title={label}
          open={isError ? true : undefined}
          placement="left"
          arrow
          slotProps={{ popper: { container: overlayContainer } }}>
          <span>
            <IconButton
              size="small"
              onClick={handleClick}
              aria-label={label}
              data-testid="map-location-control"
              data-tour="location-control-toggle"
              sx={{
                bgcolor: isError ? 'error.main' : 'background.paper',
                borderRadius: '4px',
                height: 44,
                width: 44,
                '&:hover': { bgcolor: isError ? 'error.dark' : '#f4f4f4' }
              }}>
              {icon}
            </IconButton>
          </span>
        </Tooltip>
        {mode !== MODE.OFF && isUpdating && (
          <Typography
            component="span"
            variant="body2"
            data-testid="map-location-status"
            sx={{
              position: 'absolute',
              right: '100%',
              bottom: '100%',
              mb: 1.5,
              mr: 1,
              bgcolor: 'background.paper',
              color: 'text.primary',
              borderRadius: 1,
              boxShadow: 2,
              px: 1.5,
              py: 0.75,
              width: 'max-content',
              maxWidth: 'min(48vw, 14rem)'
            }}>
            {status}
          </Typography>
        )}
      </CustomControl>
      {mode !== MODE.OFF && (
        <CustomControl position="bottomright" useLeafletControl>
          <Tooltip
            title={stopLabel}
            placement="left"
            slotProps={{ popper: { container: overlayContainer } }}>
            <IconButton
              data-testid="map-location-stop"
              aria-label={stopLabel}
              onClick={handleStop}
              sx={{
                bgcolor: 'background.paper',
                borderRadius: 1,
                width: 44,
                height: 44,
                '&:hover': { bgcolor: 'background.default' }
              }}>
              <LocationDisabledIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </CustomControl>
      )}
      {showNorthButton && (
        <NorthResetControl bearing={needleBearing} onClick={handleNorthClick} />
      )}
    </>
  );
};

export default LocationControl;
