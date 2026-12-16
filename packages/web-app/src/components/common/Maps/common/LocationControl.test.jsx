import { render, screen, act, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import LocationControl from './LocationControl';
import * as MapLocationContext from './MapLocationContext';
import { HEADING_UP_OFFSET_RATIO } from './userLocationStyle';

const { MapLocationProvider, MODE } = MapLocationContext;

// --- Mocks ---

const mapEventHandlers = {};
const mockMap = {
  distance: vi.fn(() => 0),
  setBearing: vi.fn(),
  getBearing: vi.fn(() => 0),
  setView: vi.fn(),
  getZoom: vi.fn(() => 6),
  getSize: vi.fn(() => ({ x: 800, y: 600 })),
  latLngToContainerPoint: vi.fn(() => ({ x: 400, y: 300 })),
  containerPointToLatLng: vi.fn(point => ({
    lat: 45 + point[1] / 1000,
    lng: 5 + point[0] / 1000
  })),
  fire: vi.fn(),
  on: vi.fn(),
  off: vi.fn()
};

vi.mock('react-leaflet', () => ({
  useMap: () => mockMap,
  // Record the handler so tests can simulate a user drag.
  useMapEvent: (type, handler) => {
    mapEventHandlers[type] = handler;
  },
  // useIsFullscreen (via useMapOverlayContainer) subscribes by handler map.
  useMapEvents: handlers => {
    Object.assign(mapEventHandlers, handlers);
    return mockMap;
  }
}));

vi.mock('./CustomControl', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ children }) =>
      React.createElement('div', { 'data-testid': 'control' }, children)
  };
});

const mockOnError = vi.fn();
vi.mock('@/hooks', () => ({
  useNotification: () => ({ onError: mockOnError })
}));

// Drives the browser permission state synchronously; the real hook resolves
// asynchronously and has its own suite. 'prompt' is the default so the control
// behaves exactly as it did before auto-start existed.
let permissionState = 'prompt';
vi.mock('@/hooks/useGeolocationPermission', () => ({
  default: () => permissionState
}));

// --- Helpers ---

let watchSuccess;
let watchError;

const setupGeolocation = () => {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    writable: true,
    value: {
      getCurrentPosition: vi.fn(),
      watchPosition: vi.fn((success, error) => {
        watchSuccess = success;
        watchError = error;
        return 7;
      }),
      clearWatch: vi.fn()
    }
  });
};

const mockWakeLockRequest = vi.fn();

const setupWakeLock = () => {
  mockWakeLockRequest.mockResolvedValue({
    release: vi.fn(),
    addEventListener: vi.fn()
  });
  Object.defineProperty(navigator, 'wakeLock', {
    configurable: true,
    writable: true,
    value: { request: mockWakeLockRequest }
  });
};

// Make useDeviceOrientation believe it runs on a device with a compass.
const setupOrientation = () => {
  Object.defineProperty(navigator, 'maxTouchPoints', {
    configurable: true,
    writable: true,
    value: 5
  });
  window.matchMedia =
    window.matchMedia ||
    (() => ({
      matches: true,
      addListener: () => {},
      removeListener: () => {}
    }));
};

const emitPosition = (coords = {}, timestamp = Date.now()) =>
  act(() => {
    watchSuccess({
      timestamp,
      coords: {
        latitude: 45.111,
        longitude: 5.5244,
        accuracy: 15,
        heading: null,
        speed: null,
        ...coords
      }
    });
  });

// Dispatch an absolute orientation event; computeHeading uses 360 - alpha.
const emitHeading = heading =>
  act(() => {
    const event = new Event('deviceorientationabsolute');
    event.absolute = true;
    event.alpha = (360 - heading) % 360;
    window.dispatchEvent(event);
  });

// Every key the control can put on the button, with its en.json value. Spelled
// out rather than left to an empty messages map: with no messages react-intl
// echoes the id back, and since the mode labels ARE their own English text the
// assertions below would have passed just as well on a key that no longer
// exists in any lang file. Listing them makes the tests exercise a real lookup,
// and the semantic error keys — whose value differs from the id — turn a
// missing translation into a failure rather than a silent pass.
const MESSAGES = {
  'location.acquisition.searching': 'Searching for your position…',
  'location.tracking.stop': 'Stop tracking',
  'Use my location': 'Use my location',
  'Compass mode': 'Compass mode',
  'Recenter on your location': 'Recenter on your location',
  'Reset to north': 'Reset to north',
  'location.error.denied':
    'Location access denied. Enable it in your browser settings.',
  'location.error.unavailable': 'Your position could not be determined.',
  'location.error.timeout': 'Location request timed out. Please try again.',
  'compass.error.denied':
    'Compass access denied. Enable it in your browser settings.',
  'compass.error.unavailable': 'No compass available on this device.'
};

const controlTree = (isFullscreen = true) => (
  <IntlProvider locale="en" messages={MESSAGES}>
    <MapLocationProvider>
      {isFullscreen && <LocationControl />}
    </MapLocationProvider>
  </IntlProvider>
);

const renderControl = () => render(controlTree());

const button = () => screen.getByTestId('map-location-control');
// The north badge joins the stack in compass mode, so read the main control.
const label = () => button().getAttribute('aria-label');

beforeEach(() => {
  vi.clearAllMocks();
  permissionState = 'prompt';
  watchSuccess = undefined;
  watchError = undefined;
  mockMap.getZoom.mockReturnValue(6);
  mockMap.getBearing.mockReturnValue(0);
  Object.keys(mapEventHandlers).forEach(k => delete mapEventHandlers[k]);
  setupGeolocation();
  setupOrientation();
  setupWakeLock();
});

// --- Tests ---

describe('LocationControl', () => {
  it('does not track the position until the user activates it', () => {
    renderControl();
    expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
  });

  it('switches accuracy on demand and fully stops after a drag', async () => {
    permissionState = 'granted';
    renderControl();
    const geo = navigator.geolocation;
    expect(geo.watchPosition.mock.calls[0][2].enableHighAccuracy).toBe(false);
    emitPosition();
    act(() => button().click());
    expect(geo.clearWatch).toHaveBeenCalledTimes(1);
    expect(geo.watchPosition.mock.calls[1][2].enableHighAccuracy).toBe(true);
    act(() => mapEventHandlers.dragstart());
    expect(geo.clearWatch).toHaveBeenCalledTimes(1);
    const lock = await mockWakeLockRequest.mock.results[0].value;
    act(() => screen.getByTestId('map-location-stop').click());
    expect(geo.clearWatch).toHaveBeenCalledTimes(2);
    expect(lock.release).toHaveBeenCalledTimes(1);
    expect(label()).toBe('Use my location');
    expect(screen.queryByTestId('map-location-stop')).not.toBeInTheDocument();
  });

  it('stops on permission revocation without waiting for a GPS error', () => {
    permissionState = 'granted';
    const view = renderControl();
    emitPosition();
    permissionState = 'denied';
    view.rerender(controlTree());
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledTimes(1);
    expect(label()).toBe('Use my location');
  });

  it('releases the screen when a grant expires and allows a new tap at prompt', async () => {
    permissionState = 'granted';
    const view = renderControl();
    act(() => button().click());
    emitPosition();
    const lock = await mockWakeLockRequest.mock.results[0].value;
    permissionState = 'prompt';
    view.rerender(controlTree());
    expect(lock.release).toHaveBeenCalledOnce();
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledTimes(2);
    expect(label()).toBe('Use my location');
    act(() => button().click());
    expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(3);
    expect(mockWakeLockRequest).toHaveBeenCalledTimes(2);
  });

  it('auto-starts on entering fullscreen under Strict Mode with a known grant', () => {
    permissionState = 'granted';
    const view = render(controlTree(false), { reactStrictMode: true });
    expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
    view.rerender(controlTree(true));
    expect(label()).toBe('Recenter on your location');
    expect(navigator.geolocation.watchPosition).toHaveBeenCalledOnce();
    view.rerender(controlTree(false));
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledOnce();
  });

  it('recovers without leaving compass mode or asking for a retry', () => {
    vi.useFakeTimers();
    try {
      permissionState = 'granted';
      renderControl();
      act(() => button().click());
      emitPosition();
      emitHeading(90);
      act(() => button().click());
      expect(label()).toBe('Reset to north');
      act(() => vi.advanceTimersByTime(16000));
      expect(
        screen.queryByTestId('map-location-status')
      ).not.toBeInTheDocument();
      act(() => vi.advanceTimersByTime(23000));
      expect(
        screen.queryByTestId('map-location-status')
      ).not.toBeInTheDocument();
      expect(label()).toBe('Reset to north');
      expect(button()).toHaveAccessibleDescription(
        MESSAGES['location.acquisition.searching']
      );
      expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(3);
      mockMap.setView.mockClear();
      emitPosition({ latitude: 45.1111 });
      expect(mockMap.setView).toHaveBeenCalled();
      expect(label()).toBe('Reset to north');
      expect(mockWakeLockRequest).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not count hidden time against the initial compass timeout', () => {
    vi.useFakeTimers();
    const hidden = vi.spyOn(document, 'hidden', 'get');
    const setHidden = value => {
      hidden.mockReturnValue(value);
      act(() => document.dispatchEvent(new Event('visibilitychange')));
    };
    try {
      renderControl();
      act(() => button().click());
      emitPosition();
      setHidden(true);
      act(() => vi.advanceTimersByTime(5000));
      setHidden(false);
      emitHeading(45);
      expect(label()).toBe('Compass mode');
      act(() => button().click());
      expect(mockMap.setBearing).toHaveBeenLastCalledWith(-45);
      setHidden(true);
      setHidden(false);
      act(() => vi.advanceTimersByTime(5000));
      emitHeading(90);
      expect(mockMap.setBearing).toHaveBeenLastCalledWith(-90);
    } finally {
      hidden.mockRestore();
      vi.useRealTimers();
    }
  });

  it('requests iOS orientation only on the compass tap and keeps following on refusal', async () => {
    const requestPermission = vi.fn().mockResolvedValue('denied');
    vi.stubGlobal('DeviceOrientationEvent', { requestPermission });
    try {
      renderControl();
      act(() => button().click());
      emitPosition();
      expect(requestPermission).not.toHaveBeenCalled();
      await act(async () => button().click());
      expect(requestPermission).toHaveBeenCalledTimes(1);
      expect(label()).toBe('Recenter on your location');
      expect(navigator.geolocation.clearWatch).not.toHaveBeenCalled();
      expect(mockOnError).toHaveBeenCalledWith(
        MESSAGES['compass.error.denied']
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('ignores a late iOS compass grant after stopping navigation', async () => {
    const { promise, resolve } = Promise.withResolvers();
    vi.stubGlobal('DeviceOrientationEvent', {
      requestPermission: () => promise
    });
    const listen = vi.spyOn(window, 'addEventListener');
    try {
      renderControl();
      act(() => button().click());
      emitPosition();
      act(() => button().click());
      act(() => screen.getByTestId('map-location-stop').click());
      await act(async () => resolve('granted'));
      expect(listen).not.toHaveBeenCalledWith(
        'deviceorientationabsolute',
        expect.any(Function),
        true
      );
    } finally {
      listen.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it('starts a single high-accuracy watch on activation', async () => {
    renderControl();
    act(() => button().click());

    await waitFor(() =>
      expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(1)
    );
    const options = navigator.geolocation.watchPosition.mock.calls[0][2];
    expect(options.enableHighAccuracy).toBe(true);
  });

  it('recenters on the user and zooms in when activated from far out', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();

    await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());
    // Zoom 6 is below focusZoom (13), so the first recenter zooms in.
    const [, zoom] = mockMap.setView.mock.calls[0];
    expect(zoom).toBe(13);
  });

  it('keeps following: a new position triggers another recenter', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());

    const callsAfterFirstFix = mockMap.setView.mock.calls.length;
    mockMap.latLngToContainerPoint.mockReturnValueOnce({ x: 401, y: 300 });
    emitPosition({ latitude: 45.111001 });
    expect(mockMap.setView).toHaveBeenCalledTimes(callsAfterFirstFix);
    mockMap.latLngToContainerPoint.mockReturnValueOnce({ x: 440, y: 310 });
    emitPosition({ latitude: 45.2, longitude: 5.6 });

    await waitFor(() =>
      expect(mockMap.setView.mock.calls.length).toBeGreaterThan(
        callsAfterFirstFix
      )
    );
  });

  it('waits for confirmation before following a large isolated jump', () => {
    renderControl();
    act(() => button().click());
    const now = Date.now();
    emitPosition({}, now - 2000);
    mockMap.setView.mockClear();
    mockMap.distance.mockReturnValueOnce(900);
    emitPosition({ latitude: 45.119 }, now - 1000);
    expect(mockMap.setView).not.toHaveBeenCalled();
    mockMap.latLngToContainerPoint.mockReturnValueOnce({ x: 900, y: 300 });
    emitPosition({ latitude: 45.119 }, now - 1000);
    expect(mockMap.setView).not.toHaveBeenCalled();
    emitPosition({ latitude: 45.11901 }, now);
    expect(mockMap.setView).toHaveBeenCalledOnce();
  });

  it('centers the user (no offset) while north-up', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    await waitFor(() =>
      expect(mockMap.containerPointToLatLng).toHaveBeenCalled()
    );

    // Container point of the user is (400, 300) in a 800x600 map: centered means
    // the requested center keeps the same x and y.
    const point = mockMap.containerPointToLatLng.mock.calls[0][0];
    expect(point[0]).toBe(400);
    expect(point[1]).toBe(300);
  });

  it('rotates the map heading-up and offsets the user downwards in compass mode', async () => {
    renderControl();
    act(() => button().click()); // → follow
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);

    act(() => button().click()); // → compass
    emitHeading(90);

    // leaflet-rotate bearing is the opposite of the device heading.
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));

    // The user is pushed to the lower third: the requested center sits above it.
    const offsetCall = mockMap.containerPointToLatLng.mock.calls
      .map(([p]) => p)
      .find(p => p[1] !== 300);
    const expectedY = 300 + 600 * (0.5 - HEADING_UP_OFFSET_RATIO);
    expect(offsetCall[1]).toBeCloseTo(expectedY, 5);
  });

  it('resets the map to north when leaving compass mode via the north button', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass
    emitHeading(90);
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));

    // The round north badge now appears (top-right) to exit compass mode.
    act(() => screen.getByTestId('map-north-reset').click());
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(0));
  });

  it('exits compass mode from the main button, resetting to north', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass
    emitHeading(90);
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));
    expect(screen.getByTestId('map-north-reset')).toBeInTheDocument();

    // The map already recenters on every fix in compass mode, so the main
    // button closes the cycle instead: back to north-up follow, north button
    // gone — same outcome as tapping the north button itself.
    mockMap.setBearing.mockClear();
    act(() => button().click());

    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(0));
    expect(screen.queryByTestId('map-north-reset')).not.toBeInTheDocument();
  });

  it('straightens the map before recentering when leaving compass mode', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass
    emitHeading(90);
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));

    mockMap.setBearing.mockClear();
    mockMap.setView.mockClear();
    act(() => button().click()); // → follow
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(0));

    // The recenter target comes from the map's rotation-aware container
    // conversions, so it is only valid for the bearing in force when it is
    // computed. Recentering first aimed at a target built for the old bearing
    // and then rotated it around a pivot caught mid-animation — the map landed
    // off-centre until the next fix silently corrected it.
    expect(mockMap.setView).toHaveBeenCalled();
    expect(mockMap.setBearing.mock.invocationCallOrder[0]).toBeLessThan(
      mockMap.setView.mock.invocationCallOrder[0]
    );
  });

  it('shows a distinct button state for each of the four modes', async () => {
    renderControl();

    expect(label()).toBe('Use my location'); // off
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    await waitFor(() => expect(label()).toBe('Compass mode')); // follow

    act(() => button().click());
    await waitFor(() => expect(label()).toBe('Reset to north')); // compass

    act(() => mapEventHandlers.dragstart());
    await waitFor(
      () => expect(label()).toBe('Recenter on your location') // located
    );
  });

  it('detaches following when a popup opens on the map', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());

    // Tapping an entrance (or any entity) opens a popup; following would
    // otherwise pan the map away from it on the next fix.
    act(() => mapEventHandlers.popupopen());
    const callsAfterPopup = mockMap.setView.mock.calls.length;

    emitPosition({ latitude: 45.3, longitude: 5.7 });
    await new Promise(r => {
      setTimeout(r, 20);
    });
    expect(mockMap.setView.mock.calls.length).toBe(callsAfterPopup);
  });

  it('stops rotating — and freezes the bearing — on a detach request', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass
    emitHeading(90);
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));

    // Fired by map affordances that move the view without opening a popup
    // (off-screen waypoint badge, cluster dive, geocoding jump).
    act(() => mapEventHandlers.followdetach());
    mockMap.setBearing.mockClear();

    emitHeading(180);
    await new Promise(r => {
      setTimeout(r, 20);
    });
    expect(mockMap.setBearing).not.toHaveBeenCalled();
    // The bearing stays where it was; the north button remains to straighten it.
    expect(screen.getByTestId('map-north-reset')).toBeInTheDocument();
  });

  it('settles the needle on north instead of unwinding a full turn', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass
    emitHeading(90);
    await waitFor(() => expect(mockMap.setBearing).toHaveBeenCalledWith(-90));

    // Freeze the rotation so the north badge stays up while we tap it.
    act(() => mapEventHandlers.followdetach());
    const northButton = () => screen.getByTestId('map-north-reset');
    // The needle carries the unwrapped bearing, not a value wrapped to [0, 360).
    expect(northButton().querySelector('svg').style.transform).toBe(
      'rotate(-90deg)'
    );

    // Straightening must reach north the short way: assigning 0 outright would
    // have animated -90° → 0° here, but +270° once the user had turned around.
    act(() => northButton().click());
    await waitFor(() =>
      expect(screen.queryByTestId('map-north-reset')).not.toBeInTheDocument()
    );
  });

  it('detaches following when the user drags the map', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());

    // Simulate a user pan.
    act(() => mapEventHandlers.dragstart());
    const callsAfterDrag = mockMap.setView.mock.calls.length;

    // A new fix must no longer move the map.
    emitPosition({ latitude: 45.3, longitude: 5.7 });
    await new Promise(r => {
      setTimeout(r, 20);
    });
    expect(mockMap.setView.mock.calls.length).toBe(callsAfterDrag);
  });

  it('keeps waiting after a timeout without asking for manual action', () => {
    renderControl();
    act(() => button().click());
    act(() => watchError({ code: 3 }));
    expect(mockOnError).not.toHaveBeenCalled();
    expect(label()).toBe(MESSAGES['location.acquisition.searching']);
    emitPosition();
    expect(mockMap.setView).toHaveBeenCalled();
  });

  it('does not rotate when the user taps while the first fix is unavailable', () => {
    renderControl();
    act(() => button().click());
    act(() => watchError({ code: 2 }));
    emitHeading(45);
    mockMap.setBearing.mockClear();

    expect(label()).toBe(MESSAGES['location.error.unavailable']);
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    act(() => button().click());
    expect(mockMap.setBearing).not.toHaveBeenCalled();
    expect(navigator.geolocation.watchPosition).toHaveBeenCalledOnce();

    emitPosition();
    expect(button()).not.toHaveAttribute('aria-disabled');
    expect(label()).toBe('Compass mode');
    expect(mockMap.setView).toHaveBeenCalled();
  });

  it('lets the user stop tracking while the first fix is pending', async () => {
    renderControl();
    act(() => button().click());
    const lock = await mockWakeLockRequest.mock.results[0].value;
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('progressbar', { hidden: true })).toBeVisible();

    act(() => screen.getByRole('button', { name: 'Stop tracking' }).click());
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledOnce();
    expect(lock.release).toHaveBeenCalledOnce();
    expect(label()).toBe('Use my location');
  });

  it('reports a denied permission on tap while Follow is waiting for a fix', () => {
    const setMode = vi.fn();
    // Hold the Follow state so the click can be tested independently of the
    // revocation effect, which normally switches tracking off immediately.
    const userLocation = vi
      .spyOn(MapLocationContext, 'useUserLocation')
      .mockReturnValue({
        hasLocation: false,
        isFresh: false,
        isNavigating: true,
        mode: MODE.FOLLOW,
        permission: 'denied',
        permissionRevoked: true,
        setMode
      });

    try {
      renderControl();
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      setMode.mockClear();

      act(() => button().click());

      expect(mockOnError).toHaveBeenCalledExactlyOnceWith(
        MESSAGES['location.error.denied']
      );
      expect(setMode).not.toHaveBeenCalled();
    } finally {
      userLocation.mockRestore();
    }
  });

  it('reports a denied permission instead of failing silently', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchError).toBeDefined());

    act(() => watchError({ code: 1 }));

    await waitFor(() => expect(mockOnError).toHaveBeenCalledTimes(1));
  });

  it.each([0, 42])('reports unknown geolocation error code %s', async code => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchError).toBeDefined());

    act(() => watchError({ code }));

    const message = MESSAGES['location.error.unavailable'];
    await waitFor(() => expect(mockOnError).toHaveBeenCalledWith(message));
    expect(label()).toBe(message);
  });

  it('re-notifies and drops back to off when the user retries after a denial', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchError).toBeDefined());
    act(() => watchError({ code: 1 }));
    await waitFor(() => expect(mockOnError).toHaveBeenCalledTimes(1));

    // Retry: without clearing the stale error, the second denial was silent.
    act(() => button().click());
    await waitFor(() =>
      expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(2)
    );
    act(() => watchError({ code: 1 }));

    await waitFor(() => expect(mockOnError).toHaveBeenCalledTimes(2));
  });

  describe('already-granted permission', () => {
    it('shows the position on arrival, without a tap and without a dialog', async () => {
      permissionState = 'granted';
      renderControl();

      await waitFor(() =>
        expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(1)
      );
      emitPosition();

      // LOCATED, never FOLLOW: the dot and its accuracy circle appear, but a map
      // the user may have opened on a specific target is not ours to move.
      await waitFor(() => expect(label()).toBe('Recenter on your location'));
      expect(mockMap.setView).not.toHaveBeenCalled();
    });

    it('leaves the screen alone until the user asks to navigate', async () => {
      permissionState = 'granted';
      renderControl();
      await waitFor(() => expect(watchSuccess).toBeDefined());
      emitPosition();
      await waitFor(() => expect(label()).toBe('Recenter on your location'));

      // Tracking nobody asked for must not burn the battery keeping the screen
      // lit; only a deliberate tap is a statement of intent to navigate.
      expect(mockWakeLockRequest).not.toHaveBeenCalled();

      act(() => button().click()); // LOCATED → FOLLOW
      await waitFor(() => expect(mockWakeLockRequest).toHaveBeenCalled());
    });

    it('zooms in and switches to high accuracy on the first tap after an auto-start', async () => {
      permissionState = 'granted';
      renderControl();
      await waitFor(() => expect(watchSuccess).toBeDefined());
      emitPosition();
      await waitFor(() => expect(label()).toBe('Recenter on your location'));

      act(() => button().click());

      // LOCATED was reached without a gesture, so this tap is the real
      // activation: zoom 6 is below focusZoom, and iOS only grants the
      // orientation permission from inside a gesture.
      await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());
      const [, zoom] = mockMap.setView.mock.calls[0];
      expect(zoom).toBe(13);
    });

    it('keeps tracking through a spurious denial', async () => {
      permissionState = 'granted';
      renderControl();
      await waitFor(() => expect(watchError).toBeDefined());
      emitPosition();
      await waitFor(() => expect(label()).toBe('Recenter on your location'));

      act(() => watchError({ code: 1 }));

      // Chrome reports code 1 for a dialog merely dismissed, and again — with no
      // dialog at all — once an origin is under its auto-embargo. Treating every
      // code 1 as final is what silently killed tracking mid-session.
      await waitFor(() => expect(mockOnError).toHaveBeenCalledTimes(1));
      expect(label()).toBe(MESSAGES['location.error.denied']);
    });

    it('does not demote a user activation when the permission lands afterwards', async () => {
      const view = renderControl();
      act(() => button().click()); // → follow
      await waitFor(() => expect(watchSuccess).toBeDefined());
      emitPosition();
      emitHeading(90);
      await waitFor(() => expect(label()).toBe('Compass mode'));

      // The user answered the dialog: PermissionStatus fires 'change'. The tap
      // must have closed the auto-start, or the arriving 'granted' would pull
      // FOLLOW back down to LOCATED and undo it.
      permissionState = 'granted';
      view.rerender(controlTree());

      expect(label()).toBe('Compass mode');
    });
  });

  it('says so immediately instead of starting a doomed watch when blocked', async () => {
    permissionState = 'denied';
    renderControl();

    act(() => button().click());

    await waitFor(() => expect(mockOnError).toHaveBeenCalledTimes(1));
    // No dialog will ever come back from here, so a watch would only buy a
    // doomed acquisition and a delayed toast.
    expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
  });

  it('signals compass follow state so heavy layers can react', async () => {
    renderControl();
    act(() => button().click());
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();
    emitHeading(90);
    act(() => button().click()); // → compass

    await waitFor(() =>
      expect(mockMap.fire).toHaveBeenCalledWith('compassfollowchange', {
        following: true
      })
    );
  });
});
