import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import useLocationTracking from '@/hooks/useLocationTracking';
import useDeviceOrientation from '@/hooks/useDeviceOrientation';
import useWakeLock from '@/hooks/useWakeLock';

const UserLocationContext = createContext(null);
const DeviceHeadingContext = createContext(null);

// LocationControl owns the mode. Dragging during navigation frees the
// camera but keeps high accuracy and the screen awake until an explicit stop.
export const MODE = {
  OFF: 'off',
  LOCATED: 'located',
  DETACHED: 'detached',
  FOLLOW: 'follow',
  COMPASS: 'compass'
};

export const MapLocationProvider = ({ children }) => {
  const [mode, setMode] = useState(MODE.OFF);
  const isNavigating = mode !== MODE.OFF && mode !== MODE.LOCATED;
  const geo = useLocationTracking({
    enabled: mode !== MODE.OFF,
    enableHighAccuracy: isNavigating
  });
  useWakeLock(isNavigating && geo.active);

  const orientation = useDeviceOrientation();
  const {
    start: startOrientation,
    stop: stopOrientation,
    needsPermission
  } = orientation;

  const wantsHeading = isNavigating && geo.active;

  // Auto-start where no user gesture is required. On iOS the Device Orientation
  // API only grants permission from inside a gesture, so there we wait for the
  // location control's tap to call start() itself.
  useEffect(() => {
    if (!wantsHeading) {
      stopOrientation();
      return;
    }
    if (!needsPermission) startOrientation();
  }, [wantsHeading, needsPermission, startOrientation, stopOrientation]);

  const userLocation = useMemo(
    () => ({ ...geo, mode, setMode, isNavigating }),
    [geo, mode, isNavigating]
  );

  return (
    <DeviceHeadingContext.Provider value={orientation}>
      <UserLocationContext.Provider value={userLocation}>
        {children}
      </UserLocationContext.Provider>
    </DeviceHeadingContext.Provider>
  );
};

MapLocationProvider.propTypes = { children: PropTypes.node };

export const useUserLocation = () => {
  const ctx = useContext(UserLocationContext);
  if (!ctx) {
    throw new Error(
      'useUserLocation must be used within a MapLocationProvider'
    );
  }
  return ctx;
};

export const useDeviceHeading = () => {
  const ctx = useContext(DeviceHeadingContext);
  if (!ctx) {
    throw new Error(
      'useDeviceHeading must be used within a MapLocationProvider'
    );
  }
  return ctx;
};
