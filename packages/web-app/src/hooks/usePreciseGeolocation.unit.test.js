import { act, renderHook } from '@testing-library/react';
import usePreciseGeolocation from './usePreciseGeolocation';

const makePosition = (accuracy, latitude = 45) => ({
  timestamp: Date.now(),
  coords: { latitude, longitude: 5, accuracy }
});

describe('usePreciseGeolocation', () => {
  let geolocation;

  beforeEach(() => {
    vi.useFakeTimers();
    geolocation = {
      watchPosition: vi.fn().mockReturnValue(42),
      clearWatch: vi.fn()
    };
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: geolocation
    });
  });

  afterEach(() => vi.useRealTimers());

  it.each([-5000, 5000])(
    'uses live readings with a provider clock offset of %i ms',
    offset => {
      const onPosition = vi.fn();
      const { result } = renderHook(() => usePreciseGeolocation());
      act(() => result.current.locate(onPosition));
      const [onFix] = geolocation.watchPosition.mock.calls[0];
      act(() => onFix({ ...makePosition(20), timestamp: Date.now() + offset }));
      act(() => vi.advanceTimersByTime(1000));
      const live = { ...makePosition(3), timestamp: Date.now() + offset };
      act(() => onFix(live));
      expect(onPosition).toHaveBeenLastCalledWith(live);
      expect(result.current.isLocating).toBe(false);
      expect(geolocation.clearWatch).toHaveBeenCalledOnce();
    }
  );

  it('does not confirm a cached point with a duplicate or an older sample', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    const cached = { ...makePosition(2), timestamp: Date.now() - 3600000 };
    act(() => onFix(cached));
    act(() => vi.advanceTimersByTime(1000));
    act(() => onFix(cached));
    act(() => onFix({ ...cached, timestamp: cached.timestamp - 500 }));
    expect(onPosition).not.toHaveBeenCalled();
    expect(result.current.isLocating).toBe(true);
  });

  it('discards an old cache hit before confirming a slow provider clock', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    act(() => onFix({ ...makePosition(1), timestamp: Date.now() - 3600000 }));
    act(() => onFix({ ...makePosition(2), timestamp: Date.now() - 60000 }));
    expect(onPosition).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    const live = { ...makePosition(4), timestamp: Date.now() - 60000 };
    act(() => onFix(live));
    expect(onPosition).toHaveBeenCalledExactlyOnceWith(live);
    expect(result.current.isLocating).toBe(true);
  });

  it('ignores a precise cached position from before the survey', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    act(() => onFix({ ...makePosition(2), timestamp: Date.now() - 3600000 }));
    expect(result.current.isLocating).toBe(true);
    expect(onPosition).not.toHaveBeenCalled();
    act(() => onFix(makePosition(3)));
    expect(onPosition).toHaveBeenCalledTimes(1);
  });

  it('lets a coarse first fix converge, ignoring less accurate fixes', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    expect(geolocation.watchPosition).not.toHaveBeenCalled();
    act(() => result.current.locate(onPosition));
    const [onFix, , options] = geolocation.watchPosition.mock.calls[0];
    expect(options).toEqual({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 60000
    });

    act(() => onFix(makePosition(100)));
    expect(result.current.isLocating).toBe(true);
    act(() => onFix(makePosition(25, 45.1)));
    act(() => onFix(makePosition(80, 45.2)));
    expect(onPosition).toHaveBeenCalledTimes(2);
    expect(onPosition).toHaveBeenLastCalledWith(makePosition(25, 45.1));
    expect(geolocation.clearWatch).not.toHaveBeenCalled();

    act(() => onFix(makePosition(6.4, 45.3)));
    expect(result.current.isLocating).toBe(true);
    expect(geolocation.clearWatch).not.toHaveBeenCalled();
    act(() => onFix(makePosition(3.01, 45.4)));
    expect(result.current.isLocating).toBe(true);
    act(() => onFix(makePosition(3, 45.5)));
    expect(result.current.isLocating).toBe(false);
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
    act(() => onFix(makePosition(2, 45.6)));
    expect(onPosition).toHaveBeenCalledTimes(5);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the best available fix when the acquisition deadline expires', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    act(() => onFix(makePosition(100)));
    const best = makePosition(6.4, 45.1);
    act(() => onFix(best));
    expect(result.current.isLocating).toBe(true);
    act(() => vi.advanceTimersByTime(60000));
    expect(result.current.isLocating).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.hasTimedOut).toBe(true);
    expect(onPosition).toHaveBeenLastCalledWith(best);
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
  });

  it('reports a timeout without changing the position if no valid fix arrives', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    act(() => onFix(makePosition(NaN)));
    act(() => onFix(makePosition(-1)));
    act(() => vi.advanceTimersByTime(60000));
    expect(result.current.error).toBe(3);
    expect(result.current.hasTimedOut).toBe(true);
    expect(result.current.isLocating).toBe(false);
    expect(onPosition).not.toHaveBeenCalled();
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
  });

  it('recovers from transient errors but stops immediately on denied access', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix, onError] = geolocation.watchPosition.mock.calls[0];
    act(() => onError({ code: 2 }));
    act(() => onError({ code: 3 }));
    expect(result.current.isLocating).toBe(true);
    expect(result.current.error).toBeNull();
    act(() => onFix(makePosition(25)));
    act(() => onError({ code: 1 }));
    expect(result.current.isLocating).toBe(false);
    expect(result.current.error).toBe(1);
    expect(vi.getTimerCount()).toBe(0);

    act(() => result.current.locate(onPosition));
    expect(result.current.error).toBeNull();
    expect(result.current.isLocating).toBe(true);
  });

  it('ignores callbacks from a cancelled or replaced acquisition', () => {
    const onPosition = vi.fn();
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onOldFix, onOldError] = geolocation.watchPosition.mock.calls[0];
    act(() => result.current.locate(onPosition));
    act(() => onOldFix(makePosition(5)));
    act(() => onOldError({ code: 1 }));
    expect(onPosition).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
    expect(result.current.isLocating).toBe(true);
    const [onFix] = geolocation.watchPosition.mock.calls[1];
    act(() => result.current.cancel());
    act(() => onFix(makePosition(5)));
    expect(onPosition).not.toHaveBeenCalled();
    expect(result.current.isLocating).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('releases the GPS and ignores late callbacks on unmount', () => {
    const onPosition = vi.fn();
    const { result, unmount } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(onPosition));
    const [onFix] = geolocation.watchPosition.mock.calls[0];
    unmount();
    expect(geolocation.clearWatch).toHaveBeenCalledWith(42);
    expect(vi.getTimerCount()).toBe(0);
    act(() => onFix(makePosition(5)));
    expect(onPosition).not.toHaveBeenCalled();
  });

  it('clears the watch even when the provider calls back synchronously', () => {
    geolocation.watchPosition.mockImplementation(onFix => {
      onFix(makePosition(3));
      return 7;
    });
    const { result } = renderHook(() => usePreciseGeolocation());
    act(() => result.current.locate(vi.fn()));
    expect(result.current.isLocating).toBe(false);
    expect(geolocation.clearWatch).toHaveBeenCalledWith(7);
    expect(vi.getTimerCount()).toBe(0);
  });
});
