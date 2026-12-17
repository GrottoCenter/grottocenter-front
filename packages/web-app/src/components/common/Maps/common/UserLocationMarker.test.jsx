import React from 'react';
import { render, act, waitFor } from '@testing-library/react';
import UserLocationMarker from './UserLocationMarker';
import {
  MapLocationProvider,
  MODE,
  useUserLocation
} from './MapLocationContext';

// --- Mocks ---

const mockMap = { hasLayer: vi.fn(() => false) };
const circleProps = vi.fn();

vi.mock('react-leaflet', () => {
  const { createElement } = require('react');
  return {
    useMap: () => mockMap,
    Circle: props => {
      circleProps(props);
      return createElement('div', { 'data-testid': 'accuracy-circle' });
    }
  };
});

// A minimal L.marker stand-in exposing the element so the cone can be inspected.
let markerInstance;
vi.mock('leaflet', () => {
  const divIcon = opts => ({ options: opts });
  const marker = (latlng, options) => {
    const element = document.createElement('div');
    element.innerHTML = options.icon.options.html;
    markerInstance = {
      options,
      latlng,
      element,
      setLatLng: vi.fn(function setLatLng(next) {
        this.latlng = next;
      }),
      getElement: () => element,
      addTo: vi.fn(),
      remove: vi.fn()
    };
    return markerInstance;
  };
  const api = { divIcon, marker };
  return { __esModule: true, default: api, ...api };
});

// --- Helpers ---

let watchSuccess;

const setupGeolocation = () => {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    writable: true,
    value: {
      getCurrentPosition: vi.fn(),
      watchPosition: vi.fn(success => {
        watchSuccess = success;
        return 3;
      }),
      clearWatch: vi.fn()
    }
  });
};

// Turns the shared watch on, the way the location control does.
const Activate = () => {
  const { setMode } = useUserLocation();
  React.useEffect(() => {
    setMode(MODE.FOLLOW);
  }, [setMode]);
  return null;
};

const renderMarker = () =>
  render(
    <MapLocationProvider>
      <Activate />
      <UserLocationMarker />
    </MapLocationProvider>
  );

const emitPosition = (coords = {}, timestamp = Date.now()) =>
  act(() => {
    watchSuccess({
      timestamp,
      coords: {
        latitude: 45.111,
        longitude: 5.5244,
        accuracy: 20,
        heading: null,
        speed: null,
        ...coords
      }
    });
  });

const emitHeading = heading =>
  act(() => {
    const event = new Event('deviceorientationabsolute');
    event.absolute = true;
    event.alpha = (360 - heading) % 360;
    window.dispatchEvent(event);
  });

const cone = () => markerInstance.element.querySelector('.user-location-cone');

beforeEach(() => {
  vi.clearAllMocks();
  markerInstance = null;
  setupGeolocation();
  Object.defineProperty(navigator, 'maxTouchPoints', {
    configurable: true,
    writable: true,
    value: 5
  });
});

// --- Tests ---

describe('UserLocationMarker', () => {
  it('creates a marker that rotates with the map view', () => {
    renderMarker();
    expect(markerInstance.options.rotateWithView).toBe(true);
    // It must never intercept clicks meant for the map.
    expect(markerInstance.options.interactive).toBe(false);
  });

  it('places the dot on the map once a fix arrives', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();

    await waitFor(() => expect(markerInstance.addTo).toHaveBeenCalled());
    expect(markerInstance.setLatLng).toHaveBeenCalledWith([45.111, 5.5244]);
  });

  it('draws the accuracy circle with the reported radius', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition({ accuracy: 42 });

    await waitFor(() => {
      const last = circleProps.mock.calls.at(-1)?.[0];
      expect(last?.radius).toBe(42);
    });
  });

  it('hides the direction cone while no heading is known', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition();

    await waitFor(() => expect(cone().style.display).toBe('none'));
  });

  it('points the cone at the magnetometer heading, even while stationary', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    // Stationary device: the GPS gives no course at all.
    emitPosition({ heading: null, speed: null });
    emitHeading(120);

    await waitFor(() => expect(cone().style.transform).toBe('rotate(120deg)'));
    expect(cone().style.display).not.toBe('none');
  });

  it('uses only consistent moving GPS courses when there is no magnetometer', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    const now = Date.now();
    emitPosition({ heading: 90, speed: 1.5 }, now - 3000);
    expect(cone().style.display).toBe('none');
    emitPosition({ heading: 359, speed: 1.5 }, now - 2000);
    expect(cone().style.display).toBe('none');
    emitPosition({ heading: 1, speed: 1.5 }, now - 1000);
    expect(cone().style.transform).toBe('rotate(1deg)');
    expect(cone().style.display).toBe('');
    emitPosition({ heading: 1, speed: 0.2 }, now);
    expect(cone().style.display).toBe('none');
  });

  it('does not use a stationary course and drops a stale compass reading', () => {
    vi.useFakeTimers();
    try {
      renderMarker();
      emitPosition({ heading: 42, speed: 0 });
      expect(cone().style.display).toBe('none');
      emitHeading(45);
      expect(cone().style.display).toBe('');
      act(() => vi.advanceTimersByTime(9000));
      emitHeading(45);
      act(() => vi.advanceTimersByTime(2000));
      expect(cone().style.display).toBe('');
      emitPosition();
      act(() => vi.advanceTimersByTime(9000));
      expect(cone().style.display).toBe('none');
      emitHeading(45);
      expect(cone().style.display).toBe('');
    } finally {
      vi.useRealTimers();
    }
  });

  it('prefers the magnetometer over the GPS course', async () => {
    renderMarker();
    await waitFor(() => expect(watchSuccess).toBeDefined());
    emitPosition({ heading: 40, speed: 1.5 }, Date.now() - 1000);
    emitPosition({ heading: 42, speed: 1.5 });
    expect(cone().style.transform).toBe('rotate(42deg)');
    emitHeading(200);

    await waitFor(() => expect(cone().style.transform).toBe('rotate(200deg)'));
  });
});
