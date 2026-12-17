import { renderHook, act } from '@testing-library/react';
import useGeolocation from './useGeolocation';
import useLocationTracking from './useLocationTracking';

// The real hook resolves asynchronously and is covered by its own suite; here we
// only need to drive the state the watch reacts to, synchronously.
let permissionState = 'granted';
vi.mock('./useGeolocationPermission', () => ({
  default: () => permissionState
}));

const makePosition = (overrides = {}, timestamp = Date.now()) => ({
  timestamp,
  coords: {
    latitude: 45.1,
    longitude: 5.7,
    accuracy: 12,
    heading: null,
    speed: null,
    ...overrides
  }
});

const setVisibility = state =>
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state
  });

const goToBackgroundAndBack = () => {
  setVisibility('hidden');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
  setVisibility('visible');
  act(() => document.dispatchEvent(new Event('visibilitychange')));
};

describe('useGeolocation', () => {
  let geolocation;

  beforeEach(() => {
    permissionState = 'granted';
    geolocation = {
      getCurrentPosition: vi.fn(),
      watchPosition: vi.fn().mockReturnValue(42),
      clearWatch: vi.fn()
    };
    Object.defineProperty(navigator, 'geolocation', {
      value: geolocation,
      configurable: true,
      writable: true
    });
    setVisibility('visible');
  });

  it('requests a fix with a finite timeout and no high-accuracy hint by default', () => {
    renderHook(() => useGeolocation());
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    const options = geolocation.getCurrentPosition.mock.calls[0][2];
    expect(options).toEqual({
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 10000
    });
  });

  it('respects enableHighAccuracy=true when the consumer needs GPS', () => {
    renderHook(() => useGeolocation({ enableHighAccuracy: true }));
    const options = geolocation.getCurrentPosition.mock.calls[0][2];
    expect(options.enableHighAccuracy).toBe(true);
  });

  it('drops the per-fix timeout and the position cache when watching', () => {
    renderHook(() => useLocationTracking());
    const options = geolocation.watchPosition.mock.calls[0][2];
    // A finite timeout applies to EVERY acquisition, so it turns an ordinary
    // slow field fix into a TIMEOUT error; a watch used for navigation also
    // wants the freshest fix rather than a cached one.
    // 0xFFFFFFFF and 0 are the spec's own defaults for these two members.
    expect(options).toEqual({
      enableHighAccuracy: true,
      timeout: 0xffffffff,
      maximumAge: 0
    });
  });

  it('stays dormant while disabled (no prompt, no tracking)', () => {
    renderHook(() => useLocationTracking({ enabled: false }));
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
  });

  it('watches the position and clears the watch on unmount', () => {
    const { unmount } = renderHook(() => useLocationTracking());
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    unmount();
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
  });

  it('exposes no position at all until a fix lands', () => {
    // A sentinel position would read as a real one, and a consumer forgetting
    // to check hasLocation would silently place the user on null island (0, 0)
    // instead of failing.
    const { result } = renderHook(() => useGeolocation());
    expect(result.current.location).toBeNull();
    expect(result.current.accuracy).toBeNull();
    expect(result.current.hasLocation).toBe(false);
  });

  it('exposes the position and its accuracy once a fix lands', () => {
    const { result } = renderHook(() => useGeolocation());
    const onPosition = geolocation.getCurrentPosition.mock.calls[0][0];
    act(() => onPosition(makePosition()));

    expect(result.current.location).toEqual({ lat: 45.1, lng: 5.7 });
    expect(result.current.accuracy).toBe(12);
    expect(result.current.hasLocation).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('keeps the location reference stable across unrelated renders', () => {
    const { result, rerender } = renderHook(() => useGeolocation());
    act(() => geolocation.getCurrentPosition.mock.calls[0][0](makePosition()));

    const first = result.current.location;
    rerender();

    // Consumers recentre the map on every change of `location`; a fresh object
    // per render would make that fire forever.
    expect(result.current.location).toBe(first);
  });

  it('normalises a stationary device to a null heading and speed', () => {
    const { result } = renderHook(() => useGeolocation());
    const onPosition = geolocation.getCurrentPosition.mock.calls[0][0];
    act(() => onPosition(makePosition({ heading: null, speed: null })));

    expect(result.current.gpsHeading).toBeNull();
    expect(result.current.speed).toBeNull();
  });

  it('exposes the GPS course while moving', () => {
    const { result } = renderHook(() => useGeolocation());
    const onPosition = geolocation.getCurrentPosition.mock.calls[0][0];
    act(() => onPosition(makePosition({ heading: 137.5, speed: 1.4 })));

    expect(result.current.gpsHeading).toBeCloseTo(137.5, 5);
    expect(result.current.speed).toBeCloseTo(1.4, 5);
  });

  it('surfaces the error code instead of failing silently', () => {
    const { result } = renderHook(() => useGeolocation());
    const onError = geolocation.getCurrentPosition.mock.calls[0][1];
    // 1 = PERMISSION_DENIED
    act(() => onError({ code: 1 }));

    expect(result.current.error).toBe(1);
    expect(result.current.hasLocation).toBe(false);
  });

  it('ignores a transient watch error once a fix is on screen', () => {
    const { result } = renderHook(() => useLocationTracking());
    const onPosition = geolocation.watchPosition.mock.calls[0][0];
    const onError = geolocation.watchPosition.mock.calls[0][1];
    act(() => onPosition(makePosition()));

    // 3 = TIMEOUT, routine in the field: the watch keeps trying and the last
    // position stays valid, so the control must not turn red and re-toast.
    act(() => onError({ code: 3 }));

    expect(result.current.error).toBeNull();
    expect(result.current.location).toEqual({ lat: 45.1, lng: 5.7 });
  });

  it('still reports a denied permission after a fix', () => {
    const { result } = renderHook(() => useLocationTracking());
    const onPosition = geolocation.watchPosition.mock.calls[0][0];
    const onError = geolocation.watchPosition.mock.calls[0][1];
    act(() => onPosition(makePosition()));
    act(() => onError({ code: 1 }));

    expect(result.current.error).toBe(1);
  });

  it('re-subscribes the watch on returning to the foreground', () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useLocationTracking());
      const onPosition = geolocation.watchPosition.mock.calls[0][0];
      act(() => onPosition(makePosition()));
      // A stale foreground return re-arms the watch as a best-effort recovery.
      act(() => vi.advanceTimersByTime(16000));

      goToBackgroundAndBack();

      expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      // Re-subscribing must not blank the dot while the new watch acquires.
      expect(result.current.hasLocation).toBe(true);
      expect(result.current.location).toEqual({ lat: 45.1, lng: 5.7 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a watch that is still delivering alone on returning to the foreground', () => {
    renderHook(() => useLocationTracking());
    const onPosition = geolocation.watchPosition.mock.calls[0][0];
    act(() => onPosition(makePosition()));

    // A brief background visit does not need a new subscription.
    goToBackgroundAndBack();

    expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    expect(geolocation.clearWatch).not.toHaveBeenCalled();
  });

  it('does not restart on foreground return while the initial dialog is pending', () => {
    vi.useFakeTimers();
    try {
      permissionState = 'prompt';
      renderHook(() => useLocationTracking());
      act(() => vi.advanceTimersByTime(16000));

      goToBackgroundAndBack();

      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.clearWatch).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves a one-shot fix alone on returning to the foreground', () => {
    renderHook(() => useGeolocation());
    goToBackgroundAndBack();
    expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('re-subscribes the watch when the page is restored from bfcache', () => {
    renderHook(() => useLocationTracking());
    act(() => geolocation.watchPosition.mock.calls[0][0](makePosition()));
    act(() =>
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', {
          persisted: true
        })
      )
    );
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
  });

  it('ignores an ordinary pageshow, which carries a live watch', () => {
    renderHook(() => useLocationTracking());
    act(() =>
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', {
          persisted: false
        })
      )
    );
    expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
  });

  describe('watchdog', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const deliverFix = () =>
      act(() => {
        const { calls } = geolocation.watchPosition.mock;
        calls[calls.length - 1][0](makePosition());
      });

    it('rejects invalid coordinates and radii before updating the map', () => {
      const { result } = renderHook(() => useLocationTracking());
      const [success] = geolocation.watchPosition.mock.calls[0];
      [
        { latitude: NaN },
        { latitude: 91 },
        { longitude: -181 },
        { accuracy: -1 },
        { accuracy: Infinity }
      ].forEach(coords => act(() => success(makePosition(coords))));
      expect(result.current.hasLocation).toBe(false);
    });

    it('does not adopt a pre-rollback replay as the new ordering floor', () => {
      const { result } = renderHook(() => useLocationTracking());
      const timestamp = Date.now();
      deliverFix();
      act(() => vi.advanceTimersByTime(3000));
      vi.setSystemTime(Date.now() - 300000);
      const [success] = geolocation.watchPosition.mock.calls[0];
      act(() => success(makePosition({}, timestamp)));
      act(() => vi.advanceTimersByTime(1000));
      expect(result.current.isStale).toBe(true);
      act(() => success(makePosition({ latitude: 46 })));
      expect(result.current.location.lat).toBe(46);
      expect(result.current.isFresh).toBe(true);
    });

    it('rejects other pre-rollback timestamps before and after reacquisition', () => {
      const { result } = renderHook(() => useLocationTracking());
      const [success] = geolocation.watchPosition.mock.calls[0];
      const before = Date.now();
      deliverFix();
      act(() => vi.advanceTimersByTime(3000));
      vi.setSystemTime(Date.now() - 300000);
      act(() => vi.advanceTimersByTime(1000));
      expect(result.current.isStale).toBe(true);

      act(() => success(makePosition({ latitude: 43 }, before - 1000)));
      expect(result.current.isFresh).toBe(false);
      expect(result.current.timestamp).toBe(before);
      act(() => success(makePosition({ latitude: 46 })));
      expect(result.current.isFresh).toBe(true);
      expect(result.current.location.lat).toBe(46);

      act(() => success(makePosition({ latitude: 44 }, before + 1000)));
      expect(result.current.location.lat).toBe(46);
      act(() => vi.advanceTimersByTime(1000));
      act(() => success(makePosition({ latitude: 47 })));
      expect(result.current.location.lat).toBe(47);
    });

    it('accepts a newer probe after the first watch fix without a clock jump', () => {
      const { result } = renderHook(() => useLocationTracking());
      act(() => vi.advanceTimersByTime(15000));
      deliverFix();
      act(() => vi.advanceTimersByTime(2000));
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      expect(result.current.location.lat).toBe(46);
    });

    it('expires the last known point in passive mode without polling', () => {
      const { result } = renderHook(() =>
        useLocationTracking({ enableHighAccuracy: false })
      );
      deliverFix();
      expect(result.current.isFresh).toBe(true);
      act(() => vi.advanceTimersByTime(15000));
      expect(result.current.isFresh).toBe(true);
      expect(result.current.isStale).toBe(false);
      act(() => vi.advanceTimersByTime(15000));
      expect(result.current.isStale).toBe(true);
      const stale = result.current;
      act(() => vi.advanceTimersByTime(1000));
      expect(result.current).toBe(stale);
      act(() => vi.advanceTimersByTime(120000));
      expect(result.current).toBe(stale);
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
      deliverFix();
      expect(result.current.isFresh).toBe(true);
    });

    it('keeps guidance live at rest and updates accuracy without movement', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      for (let i = 0; i < 5; i += 1) {
        act(() => vi.advanceTimersByTime(15000));
        expect(result.current.isFresh).toBe(true);
        act(() => vi.advanceTimersByTime(9000));
        expect(result.current.isFresh).toBe(true);
        const [success] = geolocation.getCurrentPosition.mock.calls[i];
        act(() => success(makePosition({ accuracy: 10 - i })));
        expect(result.current.accuracy).toBe(10 - i);
        expect(result.current.timestamp).toBe(Date.now());
      }
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();
      act(() => vi.advanceTimersByTime(1000));
      act(() =>
        geolocation.watchPosition.mock.calls[0][0](
          makePosition({ latitude: 45.1001 })
        )
      );
      expect(result.current.location.lat).toBe(45.1001);
    });

    it('replaces a silent watch when successive probes show movement', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();

      act(() => vi.advanceTimersByTime(15000));
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 45.10015 })
        )
      );
      act(() => vi.advanceTimersByTime(21000));
      act(() =>
        geolocation.getCurrentPosition.mock.calls[1][0](
          makePosition({ latitude: 45.1003 })
        )
      );
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();

      act(() => vi.advanceTimersByTime(9000));
      expect(result.current.isFresh).toBe(true);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      expect(geolocation.clearWatch).toHaveBeenCalledOnce();
    });

    it('keeps a watch delivering advancing timestamps behind the system clock', () => {
      renderHook(() => useLocationTracking());
      const [success] = geolocation.watchPosition.mock.calls[0];
      act(() => {
        success(makePosition({}, Date.now() - 20000));
        for (let i = 0; i < 120; i += 1) {
          vi.advanceTimersByTime(1000);
          success(makePosition({}, Date.now() - 20000));
        }
      });
      goToBackgroundAndBack();
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();
      expect(geolocation.clearWatch).not.toHaveBeenCalled();
    });

    it('automatically restarts during a stuck probe without accepting its result', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(30000));
      expect(geolocation.clearWatch).toHaveBeenCalledTimes(1);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      expect(result.current.isStale).toBe(true);
      deliverFix();
      expect(result.current.isFresh).toBe(true);
    });

    it('allows a late probe to finish before replacing the watch', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      setVisibility('hidden');
      act(() => vi.advanceTimersByTime(27000));
      setVisibility('visible');
      act(() => vi.advanceTimersByTime(5000));
      expect(result.current.isStale).toBe(true);
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](makePosition())
      );
      expect(result.current.isFresh).toBe(true);
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();
    });

    it('stays out of the way while the watch keeps delivering', () => {
      renderHook(() => useLocationTracking());
      for (let i = 0; i < 6; i += 1) {
        act(() => vi.advanceTimersByTime(5000));
        deliverFix();
      }
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it('pokes the provider with a one-shot once the watch goes quiet', () => {
      renderHook(() => useLocationTracking({ enableHighAccuracy: true }));
      deliverFix();

      act(() => vi.advanceTimersByTime(14000));
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();

      // Past 15s without a fresh fix: request one without restarting the watch.
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.getCurrentPosition.mock.calls[0][2]).toEqual({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      });
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it('lets a successful poke unfreeze the position and re-arm the clock', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));

      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 45.9, longitude: 6.2 })
        )
      );
      expect(result.current.location).toEqual({ lat: 45.9, lng: 6.2 });

      // Fresh again: no second probe.
      act(() => vi.advanceTimersByTime(14000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it('limits restarts to once a minute during a prolonged outage', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();

      act(() => vi.advanceTimersByTime(120000));

      expect(geolocation.clearWatch).toHaveBeenCalledTimes(2);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(3);
      expect(result.current.hasLocation).toBe(true);
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('supervises the first acquisition too, not just a watch that stalls later', () => {
      renderHook(() => useLocationTracking());
      // No fix ever delivered: the grace period runs from subscription.
      act(() => vi.advanceTimersByTime(16000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it.each([8, 1200])(
      'recovers even when a %i m fix is replayed as a success',
      accuracy => {
        const first = makePosition({ accuracy });
        geolocation.getCurrentPosition.mockImplementation(success =>
          success(first)
        );
        const { result } = renderHook(() => useLocationTracking());
        act(() => geolocation.watchPosition.mock.calls[0][0](first));
        act(() => vi.advanceTimersByTime(29000));
        expect(geolocation.watchPosition).toHaveBeenCalledOnce();
        act(() => vi.advanceTimersByTime(1000));
        expect(result.current.isStale).toBe(true);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
        deliverFix();
        expect(result.current.isFresh).toBe(true);
      }
    );

    it('allows progressively longer acquisitions during a cold start', () => {
      renderHook(() => useLocationTracking());
      [60000, 120000, 240000, 240000].forEach((interval, index) => {
        act(() => vi.advanceTimersByTime(interval - 1000));
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(index + 1);
        act(() => vi.advanceTimersByTime(1000));
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(index + 2);
      });
      expect(geolocation.clearWatch).toHaveBeenCalledTimes(4);
      expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
    });

    it('preserves the extended cold-start window after waiting for permission', () => {
      permissionState = 'unknown';
      const { rerender } = renderHook(() => useLocationTracking());
      act(() => vi.advanceTimersByTime(60000));
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);

      permissionState = 'prompt';
      rerender();
      act(() => vi.advanceTimersByTime(30000));
      permissionState = 'granted';
      rerender();
      act(() => vi.advanceTimersByTime(119000));
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      act(() => vi.advanceTimersByTime(1000));
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(3);
    });

    it('stays quiet while the page is hidden, where silence is expected', () => {
      renderHook(() => useLocationTracking());
      deliverFix();
      setVisibility('hidden');

      act(() => vi.advanceTimersByTime(60000));

      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it('leaves a one-shot consumer unsupervised', () => {
      renderHook(() => useGeolocation());
      act(() => vi.advanceTimersByTime(60000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('stops supervising once tracking is disabled', () => {
      const { rerender } = renderHook(
        ({ enabled }) => useLocationTracking({ enabled }),
        { initialProps: { enabled: true } }
      );
      rerender({ enabled: false });
      act(() => vi.advanceTimersByTime(60000));
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    });

    it('recovers during a temporary grant still reported as prompt', () => {
      permissionState = 'prompt';
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(30000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
    });

    it('does not renew a temporary permission after a denial', () => {
      permissionState = 'prompt';
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      act(() => geolocation.getCurrentPosition.mock.calls[0][1]({ code: 1 }));
      act(() => vi.advanceTimersByTime(120000));
      expect(result.current.error).toBe(1);
      expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();
    });

    it('goes silent while a permission dialog is pending', () => {
      permissionState = 'prompt';
      renderHook(() => useLocationTracking());
      act(() => vi.advanceTimersByTime(120000));

      // Recovery must not initiate another permission request.
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.clearWatch).not.toHaveBeenCalled();
    });

    it('ends a granted watch when permission returns to prompt', () => {
      const { result, rerender } = renderHook(() => useLocationTracking());
      deliverFix();
      permissionState = 'prompt';
      rerender();
      expect(result.current.active).toBe(false);
      expect(result.current.hasLocation).toBe(false);
      expect(geolocation.clearWatch).toHaveBeenCalledOnce();
      act(() => vi.advanceTimersByTime(60000));
      expect(geolocation.watchPosition).toHaveBeenCalledOnce();
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    });

    it('does not subscribe when permission is denied outright', () => {
      permissionState = 'denied';
      renderHook(() => useLocationTracking());

      act(() => vi.advanceTimersByTime(120000));

      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
      expect(geolocation.watchPosition).not.toHaveBeenCalled();
    });

    it('supervises as before on a browser that cannot report the permission', () => {
      // Missing Permissions API preserves best-effort recovery.
      permissionState = 'unknown';
      renderHook(() => useLocationTracking({ enableHighAccuracy: true }));
      act(() => {
        const { calls } = geolocation.watchPosition.mock;
        calls[calls.length - 1][0](makePosition({ accuracy: 8 }));
      });

      act(() => vi.advanceTimersByTime(31000));

      expect(geolocation.getCurrentPosition).toHaveBeenCalled();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
    });

    it('resumes supervising as soon as the permission is granted', () => {
      permissionState = 'prompt';
      const { rerender } = renderHook(() =>
        useLocationTracking({ enableHighAccuracy: true })
      );
      act(() => vi.advanceTimersByTime(60000));
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();

      // What the PermissionStatus 'change' event does once the user answers.
      permissionState = 'granted';
      rerender();

      act(() => vi.advanceTimersByTime(16000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalled();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it('serializes recovery and rate-limits retries after a failure', () => {
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(20000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);

      // Model the first probe's native 10-second acquisition timeout.
      act(() => {
        vi.advanceTimersByTime(5000);
        geolocation.getCurrentPosition.mock.calls[0][1]({ code: 3 });
      });
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
      // An immediate failure must not produce a probe every five seconds.
      act(() => geolocation.getCurrentPosition.mock.calls[1][1]({ code: 2 }));
      act(() => vi.advanceTimersByTime(55000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(3);
    });

    it('caps probe spacing while periodically restoring the watch', () => {
      geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
        failure({ code: 3 })
      );
      renderHook(() => useLocationTracking());
      deliverFix();

      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      [30000, 60000, 120000, 120000].forEach(delay => {
        const count = geolocation.getCurrentPosition.mock.calls.length;
        act(() => vi.advanceTimersByTime(delay - 5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(count);
        act(() => vi.advanceTimersByTime(5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(count + 1);
      });
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(7);
    });

    it.each(['watch', 'recovery'])(
      'resets retry spacing after a fresh %s fix',
      source => {
        renderHook(() => useLocationTracking());
        deliverFix();
        act(() => vi.advanceTimersByTime(15000));
        act(() => geolocation.getCurrentPosition.mock.calls[0][1]({ code: 3 }));
        act(() => vi.advanceTimersByTime(30000));
        act(() => {
          if (source === 'watch') {
            deliverFix();
            geolocation.getCurrentPosition.mock.calls[1][1]({ code: 3 });
          } else {
            geolocation.getCurrentPosition.mock.calls[1][0](makePosition());
          }
        });
        act(() => vi.advanceTimersByTime(10000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
        act(() => vi.advanceTimersByTime(5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(3);
      }
    );

    it('resets retry spacing on a new activation without needing a fix', () => {
      geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
        failure({ code: 3 })
      );
      const { rerender } = renderHook(
        ({ enabled }) => useLocationTracking({ enabled }),
        { initialProps: { enabled: true } }
      );
      act(() => vi.advanceTimersByTime(105000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(3);
      rerender({ enabled: false });
      rerender({ enabled: true });

      act(() => vi.advanceTimersByTime(10000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(3);
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(4);
    });

    it.each([0, -1000, 1000])(
      'does not reset retries for a stale recovery timestamp offset by %i ms',
      offset => {
        renderHook(() => useLocationTracking());
        const timestamp = Date.now();
        deliverFix();
        act(() => vi.advanceTimersByTime(20000));
        act(() =>
          geolocation.getCurrentPosition.mock.calls[0][0](
            makePosition({}, timestamp + offset)
          )
        );
        act(() => vi.advanceTimersByTime(25000));
        act(() =>
          geolocation.getCurrentPosition.mock.calls[1][0](
            makePosition({}, timestamp + offset)
          )
        );
        act(() => vi.advanceTimersByTime(55000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
        act(() => vi.advanceTimersByTime(5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(3);
      }
    );

    it('does not let repeated old fixes postpone recovery', () => {
      const { result } = renderHook(() => useLocationTracking());
      const oldTimestamp = Date.now() - 60000;
      const success = geolocation.watchPosition.mock.calls[0][0];
      for (let i = 0; i < 4; i += 1) {
        act(() => success(makePosition({}, oldTimestamp)));
        act(() => vi.advanceTimersByTime(5000));
      }
      expect(result.current.timestamp).toBe(oldTimestamp);
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it.each([-300000, 300000])(
      'accepts fresh movement after a wall-clock adjustment of %i ms',
      adjustment => {
        const { result } = renderHook(() => useLocationTracking());
        deliverFix();
        act(() => vi.advanceTimersByTime(15000));
        const oldTimestamp = Date.now();
        const recoverySuccess = geolocation.getCurrentPosition.mock.calls[0][0];

        vi.setSystemTime(Date.now() + adjustment);
        act(() => vi.advanceTimersByTime(1000));
        const timestamp = Date.now();
        act(() =>
          geolocation.watchPosition.mock.calls[0][0](
            makePosition({ latitude: 46 }, timestamp)
          )
        );
        act(() => {
          recoverySuccess(makePosition({ latitude: 44 }, oldTimestamp));
          geolocation.watchPosition.mock.calls[0][0](
            makePosition({ latitude: 43 }, timestamp - 1000)
          );
        });
        expect(result.current.location.lat).toBe(46);
        expect(result.current.timestamp).toBe(timestamp);

        act(() => vi.advanceTimersByTime(19000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
      }
    );

    it.each([-300000, 300000])(
      'preserves recovery spacing after a wall-clock adjustment of %i ms',
      adjustment => {
        geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
          failure({ code: 3 })
        );
        renderHook(() => useLocationTracking());
        deliverFix();
        act(() => vi.advanceTimersByTime(15000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);

        vi.setSystemTime(Date.now() + adjustment);
        act(() => vi.advanceTimersByTime(25000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        act(() => vi.advanceTimersByTime(5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
      }
    );

    it('still reports probe permission denial after a watch fix rebases the clock', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      const recoveryError = geolocation.getCurrentPosition.mock.calls[0][1];
      vi.setSystemTime(Date.now() + 300000);
      deliverFix();
      act(() => recoveryError({ code: 1 }));
      expect(result.current.error).toBe(1);
    });

    it('supervises the first acquisition after a backward clock adjustment', () => {
      renderHook(() => useLocationTracking());
      act(() => vi.advanceTimersByTime(10000));
      vi.setSystemTime(Date.now() - 300000);
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('accepts a provider clock ahead of the device without accepting older fixes', () => {
      const { result } = renderHook(() => useLocationTracking());
      const timestamp = Date.now() + 5000;
      const success = geolocation.watchPosition.mock.calls[0][0];
      act(() => success(makePosition({ latitude: 44 }, timestamp)));
      expect(result.current.location.lat).toBe(44);
      expect(result.current.timestamp).toBe(timestamp);

      act(() => vi.advanceTimersByTime(1000));
      act(() => success(makePosition({ latitude: 43 }, timestamp - 1000)));
      expect(result.current.location.lat).toBe(44);
      act(() => success(makePosition({ latitude: 46 }, timestamp + 1000)));
      expect(result.current.location.lat).toBe(46);

      act(() => vi.advanceTimersByTime(19000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('does not let a repeated future provider timestamp postpone recovery', () => {
      renderHook(() => useLocationTracking());
      const timestamp = Date.now() + 300000;
      const success = geolocation.watchPosition.mock.calls[0][0];
      act(() => success(makePosition({}, timestamp)));
      for (let i = 0; i < 3; i += 1) {
        act(() => vi.advanceTimersByTime(5000));
        act(() => success(makePosition({}, timestamp)));
      }
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it('resets recovery backoff for an advancing future provider timestamp', () => {
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({}, Date.now() + 5000)
        )
      );
      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
    });

    it.each([false, true])(
      'recovers immediately after sleep with a stopped monotonic clock (hasFix=%s)',
      hasFix => {
        renderHook(() => useLocationTracking());
        if (hasFix) deliverFix();
        act(() => vi.advanceTimersByTime(5000));
        setVisibility('hidden');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        vi.setSystemTime(Date.now() + 600000);
        goToBackgroundAndBack();
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(hasFix ? 2 : 1);
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      }
    );

    it('coordinates paired resume events after sleep without invalidating the probe', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      setVisibility('hidden');
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      vi.setSystemTime(Date.now() + 600000);
      goToBackgroundAndBack();
      act(() =>
        window.dispatchEvent(
          new PageTransitionEvent('pageshow', { persisted: true })
        )
      );
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      expect(result.current.location.lat).toBe(46);
    });

    it.each([
      [1, 60000],
      [2, 120000],
      [3, 120000]
    ])(
      'satisfies backoff after sleep following %i failed probes, preserving the next %i ms delay',
      (failedProbes, nextDelay) => {
        geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
          failure({ code: 3 })
        );
        renderHook(() => useLocationTracking());
        deliverFix();
        [15000, 30000, 60000].slice(0, failedProbes).forEach(delay => {
          act(() => vi.advanceTimersByTime(delay));
        });
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(
          failedProbes
        );

        const watches = failedProbes;
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(watches);
        setVisibility('hidden');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        vi.setSystemTime(Date.now() + 600000);
        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(
          failedProbes + 1
        );
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(watches + 1);

        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(
          failedProbes + 1
        );
        // Monotonic age is genuinely stale here, so re-arming is still allowed.
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(watches + 2);

        act(() => vi.advanceTimersByTime(nextDelay - 5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(
          failedProbes + 1
        );
        act(() => vi.advanceTimersByTime(5000));
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(
          failedProbes + 2
        );
      }
    );

    it.each([
      ['visibilitychange', 'pageshow'],
      ['pageshow', 'visibilitychange']
    ])(
      'satisfies backoff once for %s followed by %s, even with immediate failure',
      (first, second) => {
        geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
          failure({ code: 3 })
        );
        renderHook(() => useLocationTracking());
        deliverFix();
        act(() => vi.advanceTimersByTime(5000));
        setVisibility('hidden');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        vi.setSystemTime(Date.now() + 600000);
        setVisibility('visible');
        [first, second].forEach(type =>
          act(() => {
            if (type === 'pageshow') {
              window.dispatchEvent(
                new PageTransitionEvent('pageshow', { persisted: true })
              );
            } else {
              document.dispatchEvent(new Event('visibilitychange'));
            }
          })
        );
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);

        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);

        vi.setSystemTime(Date.now() + 600000);
        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(3);
      }
    );

    it.each([false, true])(
      'does not rediscover a handled sleep during repeated ordinary returns (hasFix=%s)',
      hasFix => {
        geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
          failure({ code: 3 })
        );
        renderHook(() => useLocationTracking());
        if (hasFix) deliverFix();
        act(() => vi.advanceTimersByTime(5000));
        vi.setSystemTime(Date.now() + 600000);
        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        for (let i = 0; i < 3; i += 1) goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(hasFix ? 2 : 1);

        vi.setSystemTime(Date.now() - 300000);
        goToBackgroundAndBack();
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(hasFix ? 3 : 1);
      }
    );

    it('uses a newer position clock rebase as the next resume reference', () => {
      geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
        failure({ code: 3 })
      );
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(5000));
      vi.setSystemTime(Date.now() + 600000);
      goToBackgroundAndBack();
      vi.setSystemTime(Date.now() + 300000);
      deliverFix();
      goToBackgroundAndBack();
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);

      vi.setSystemTime(Date.now() + 600000);
      goToBackgroundAndBack();
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(3);
    });

    it('keeps the native recovery lock across sleep and probes after it settles', () => {
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      const failure = geolocation.getCurrentPosition.mock.calls[0][1];
      setVisibility('hidden');
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      vi.setSystemTime(Date.now() + 600000);
      goToBackgroundAndBack();
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);

      act(() => failure({ code: 3 }));
      act(() => vi.advanceTimersByTime(5000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
    });

    it('preserves backoff on an ordinary foreground return without a clock jump', () => {
      geolocation.getCurrentPosition.mockImplementation((_success, failure) =>
        failure({ code: 3 })
      );
      renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      goToBackgroundAndBack();
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);

      act(() => vi.advanceTimersByTime(30000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
    });

    it('ignores an old recovery response after a newer watch fix', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      const recoveryTimestamp = Date.now();
      act(() => vi.advanceTimersByTime(1000));
      act(() =>
        geolocation.watchPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 44 }, recoveryTimestamp)
        )
      );
      expect(result.current.location.lat).toBe(46);
      expect(result.current.timestamp).toBe(Date.now());
    });

    it('isolates recovery and watch callbacks across a foreground restart', () => {
      const { result } = renderHook(() => useLocationTracking());
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      const [oldSuccess, oldError] = geolocation.watchPosition.mock.calls[0];
      const recoverySuccess = geolocation.getCurrentPosition.mock.calls[0][0];

      goToBackgroundAndBack();
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
      // The native probe remains in flight, even though its session is obsolete.
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() =>
        geolocation.watchPosition.mock.calls[1][0](
          makePosition({ latitude: 46 })
        )
      );
      act(() => {
        oldSuccess(makePosition({ latitude: 44 }, Date.now() + 1000));
        oldError({ code: 1 });
        recoverySuccess(makePosition({ latitude: 43 }, Date.now() + 2000));
      });
      expect(result.current.location.lat).toBe(46);
      expect(result.current.error).toBeNull();

      // Settling the obsolete request releases its lock for the current watch.
      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
    });

    it('keeps an initial acquisition running through stale foreground and bfcache returns', () => {
      renderHook(() => useLocationTracking());
      setVisibility('hidden');
      act(() => vi.advanceTimersByTime(20000));
      goToBackgroundAndBack();
      act(() =>
        window.dispatchEvent(
          new PageTransitionEvent('pageshow', { persisted: true })
        )
      );
      expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
      expect(geolocation.clearWatch).not.toHaveBeenCalled();
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['visibilitychange', 'pageshow'],
      ['pageshow', 'visibilitychange']
    ])(
      'coordinates %s followed by %s without invalidating recovery',
      (first, second) => {
        const { result } = renderHook(() => useLocationTracking());
        deliverFix();
        setVisibility('hidden');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        act(() => vi.advanceTimersByTime(20000));
        setVisibility('visible');
        [first, second].forEach(type =>
          act(() => {
            if (type === 'pageshow') {
              window.dispatchEvent(
                new PageTransitionEvent('pageshow', { persisted: true })
              );
            } else {
              document.dispatchEvent(new Event('visibilitychange'));
            }
          })
        );

        expect(geolocation.watchPosition).toHaveBeenCalledTimes(2);
        expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
        act(() =>
          geolocation.getCurrentPosition.mock.calls[0][0](
            makePosition({ latitude: 46 })
          )
        );
        expect(result.current.location.lat).toBe(46);

        setVisibility('hidden');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        act(() => vi.advanceTimersByTime(20000));
        setVisibility('visible');
        act(() => document.dispatchEvent(new Event('visibilitychange')));
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(3);
      }
    );

    it('re-arms on separate bfcache returns without visibility events', () => {
      renderHook(() => useLocationTracking());
      deliverFix();
      for (let i = 0; i < 2; i += 1) {
        act(() =>
          window.dispatchEvent(
            new PageTransitionEvent('pagehide', { persisted: true })
          )
        );
        act(() =>
          window.dispatchEvent(
            new PageTransitionEvent('pageshow', { persisted: true })
          )
        );
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(i + 2);
      }
    });

    it('ignores a recovery callback after disabling tracking', () => {
      const { result, rerender } = renderHook(
        ({ enabled }) => useLocationTracking({ enabled }),
        { initialProps: { enabled: true } }
      );
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      rerender({ enabled: false });
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      expect(result.current.location).toBeNull();
    });

    it('keeps recovery serialized across a tracking restart', () => {
      const { result, rerender } = renderHook(
        ({ enabled }) => useLocationTracking({ enabled }),
        { initialProps: { enabled: true } }
      );
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      rerender({ enabled: false });
      rerender({ enabled: true });
      deliverFix();
      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
      act(() =>
        geolocation.getCurrentPosition.mock.calls[0][0](
          makePosition({ latitude: 46 })
        )
      );
      expect(result.current.location.lat).toBe(45.1);
      act(() => vi.advanceTimersByTime(15000));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
      expect(
        geolocation.getCurrentPosition.mock.calls[1][2].enableHighAccuracy
      ).toBe(true);
    });
  });

  it('rejects older or invalid timestamps but accepts movement at equal precision', () => {
    const { result } = renderHook(() => useLocationTracking());
    const success = geolocation.watchPosition.mock.calls[0][0];
    act(() => success(makePosition({}, 100)));
    act(() => success(makePosition({ latitude: 46 }, 200)));
    const acceptedLocation = result.current.location;
    act(() => {
      success(makePosition({ latitude: 44 }, 150));
      success(makePosition({ latitude: 43 }, NaN));
    });
    expect(result.current.location).toBe(acceptedLocation);
    expect(result.current.timestamp).toBe(200);
    // Millisecond resolution does not guarantee distinct timestamps.
    act(() => success(makePosition({ latitude: 47 }, 200)));
    expect(result.current.location.lat).toBe(47);
  });

  it('does not frame a map on an expired provider cache result', () => {
    const { result } = renderHook(() => useGeolocation());
    const [success] = geolocation.getCurrentPosition.mock.calls[0];
    act(() => success(makePosition({}, Date.now() - 600000)));
    expect(result.current.hasLocation).toBe(false);
    expect(result.current.error).toBe(2);
  });

  it('ignores success and error callbacks from a replaced one-shot session', () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useGeolocation({ enabled }),
      { initialProps: { enabled: true } }
    );
    const [oldSuccess, oldError] = geolocation.getCurrentPosition.mock.calls[0];
    rerender({ enabled: false });
    rerender({ enabled: true });
    act(() =>
      geolocation.getCurrentPosition.mock.calls[1][0](
        makePosition({ latitude: 46 })
      )
    );
    act(() => {
      oldSuccess(makePosition({ latitude: 44 }, Date.now() + 100));
      oldError({ code: 1 });
    });
    expect(result.current.location.lat).toBe(46);
    expect(result.current.error).toBeNull();
  });

  it('clears a stale error when re-enabled so the next session starts fresh', () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useLocationTracking({ enabled }),
      { initialProps: { enabled: true } }
    );
    const onError = geolocation.watchPosition.mock.calls[0][1];
    act(() => onError({ code: 1 }));
    expect(result.current.error).toBe(1);

    // Off → on cycle: the retry must not inherit the previous denial.
    rerender({ enabled: false });
    rerender({ enabled: true });

    expect(result.current.error).toBeNull();
  });

  it('drops the previous fix on re-enable so follow doesn’t snap to a stale position', () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useLocationTracking({ enabled }),
      { initialProps: { enabled: true } }
    );
    const onPosition = geolocation.watchPosition.mock.calls[0][0];
    act(() => onPosition(makePosition()));
    expect(result.current.hasLocation).toBe(true);

    rerender({ enabled: false });
    rerender({ enabled: true });

    expect(result.current.hasLocation).toBe(false);
  });
});
