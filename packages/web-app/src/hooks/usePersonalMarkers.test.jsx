import { act, renderHook, waitFor } from '@testing-library/react';
import {
  CancelledError,
  focusManager,
  QueryClient,
  QueryClientProvider
} from '@tanstack/react-query';
import PropTypes from 'prop-types';
import { apiDelete, apiGet, apiPut } from '@/api/client';
import { personalMarkerUrl } from '@/conf/apiRoutes';
import { authTokenName } from '@/conf/config';
import store from '@/store';
import { postLogout } from '@/actions/Login';
import {
  cachePersonalMarkers,
  readPersonalMarkers
} from '@/utils/personalMarkers';
import usePersonalMarkers from './usePersonalMarkers';

const marker = {
  id: '820c5e87-b50b-4745-a042-3643ec0ff0ee',
  lat: 45.5,
  lng: 6.5
};
const serverMarker = {
  id: marker.id,
  latitude: marker.lat,
  longitude: marker.lng
};

vi.mock('@/api/client', async importOriginal => ({
  ...(await importOriginal()),
  apiDelete: vi.fn(),
  apiGet: vi.fn(),
  apiPut: vi.fn()
}));
vi.mock('@/actions/Login', async importOriginal => ({
  ...(await importOriginal()),
  postLogout: vi.fn(() => ({ type: 'LOGOUT' }))
}));
vi.mock('@/store', () => ({
  default: { getState: vi.fn(), dispatch: vi.fn() }
}));

const setAccount = id => {
  localStorage.setItem(authTokenName, String(id));
  store.getState.mockReturnValue({
    login: {
      authTokenDecoded: { id },
      authorizationHeader: { Authorization: `Bearer ${id}` }
    }
  });
};

const renderMarkers = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  const Wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  Wrapper.propTypes = { children: PropTypes.node };
  return {
    ...renderHook(usePersonalMarkers, { initialProps: 1, wrapper: Wrapper }),
    client
  };
};

let online;
beforeEach(() => {
  localStorage.clear();
  online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  setAccount(1);
  apiGet.mockReset().mockResolvedValue([]);
  apiPut.mockReset().mockResolvedValue(serverMarker);
  apiDelete.mockReset().mockResolvedValue(null);
  store.dispatch.mockClear();
  postLogout.mockClear();
});

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.restoreAllMocks();
});

it('shows only the signed-in account’s saved markers when offline', () => {
  cachePersonalMarkers(1, [marker], 'Bearer 1');
  online.mockReturnValue(false);
  const { result, rerender } = renderMarkers();
  expect(result.current.markers).toEqual([marker]);
  rerender(null);
  expect(result.current.markers).toEqual([]);
  setAccount(2);
  rerender(2);
  expect(result.current.markers).toEqual([]);
  expect(apiGet).not.toHaveBeenCalled();
});

it('ignores previous local and queued marker formats', () => {
  localStorage.setItem(
    'grottocenter_personalMarkers_v1_1',
    JSON.stringify([marker])
  );
  localStorage.setItem(
    'grottocenter_personalMarkers_v2_1',
    JSON.stringify({ markers: [marker], pending: [{ type: 'put', ...marker }] })
  );
  online.mockReturnValue(false);
  expect(renderMarkers().result.current.markers).toEqual([]);
});

it('rejects offline edits without replaying them after reconnecting', async () => {
  cachePersonalMarkers(1, [marker], 'Bearer 1');
  online.mockReturnValue(false);
  const { result } = renderMarkers();
  apiGet.mockResolvedValue([serverMarker]);
  await act(async () => {
    await expect(result.current.addMarker(marker)).rejects.toThrow(
      'require a connection'
    );
    await expect(result.current.removeMarker(marker.id)).rejects.toThrow(
      'require a connection'
    );
  });
  expect(result.current.markers).toEqual([marker]);
  online.mockReturnValue(true);
  act(() => window.dispatchEvent(new Event('online')));
  await waitFor(() => expect(apiGet).toHaveBeenCalled());
  expect(apiPut).not.toHaveBeenCalled();
  expect(apiDelete).not.toHaveBeenCalled();
});

it('keeps the most recently fetched list for a later offline visit', async () => {
  apiGet.mockResolvedValue([serverMarker]);
  const page = renderMarkers();
  await waitFor(() => expect(page.result.current.markers).toEqual([marker]));
  page.unmount();
  online.mockReturnValue(false);
  expect(renderMarkers().result.current.markers).toEqual([marker]);
  expect(apiGet).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('/account/personal-markers'),
    {
      signal: expect.any(AbortSignal),
      cache: 'no-store'
    }
  );
});

it('does not recreate the offline snapshot when another tab signs out during a fetch', async () => {
  let respond;
  apiGet.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        respond = resolve;
      })
  );
  const { result } = renderMarkers();
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(1));

  localStorage.removeItem(authTokenName);
  await act(async () => respond([serverMarker]));
  await waitFor(() => expect(result.current.markers).toEqual([marker]));
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('applies confirmed writes even if the following list refresh fails', async () => {
  apiGet
    .mockResolvedValueOnce([])
    .mockRejectedValue(new TypeError('Network unavailable'));
  const { result } = renderMarkers();
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(1));

  await act(() => result.current.addMarker(marker));
  expect(apiPut).toHaveBeenCalledExactlyOnceWith(
    personalMarkerUrl(marker.id),
    { latitude: marker.lat, longitude: marker.lng },
    expect.any(Object)
  );
  await waitFor(() => expect(result.current.markers).toEqual([marker]));
  expect(readPersonalMarkers(1)).toEqual([marker]);

  await act(() => result.current.removeMarker(marker.id));
  expect(apiDelete).toHaveBeenCalledExactlyOnceWith(
    personalMarkerUrl(marker.id),
    undefined,
    expect.any(Object)
  );
  await waitFor(() => expect(result.current.markers).toEqual([]));
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('displays the online list with a full cache and keeps a confirmed deletion hidden', async () => {
  const original = Storage.prototype.setItem;
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
  apiGet
    .mockResolvedValueOnce([serverMarker])
    .mockRejectedValue(new TypeError('Network unavailable'));
  const { result } = renderMarkers();
  await waitFor(() => expect(result.current.markers).toEqual([marker]));

  write.mockImplementation(original);
  await act(() => result.current.removeMarker(marker.id));
  await waitFor(() => expect(result.current.markers).toEqual([]));
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('leaves the displayed and cached list intact when deletion fails', async () => {
  apiGet.mockResolvedValue([serverMarker]);
  apiDelete.mockRejectedValue(new TypeError('Network unavailable'));
  const { result } = renderMarkers();
  await waitFor(() => expect(result.current.markers).toEqual([marker]));

  await act(async () => {
    await expect(result.current.removeMarker(marker.id)).rejects.toThrow(
      'Network unavailable'
    );
  });
  expect(result.current.markers).toEqual([marker]);
  expect(readPersonalMarkers(1)).toEqual([marker]);
  expect(apiDelete).toHaveBeenCalledTimes(1);
});

it('removes an already-deleted marker from the list and offline snapshot on 404', async () => {
  apiGet
    .mockResolvedValueOnce([serverMarker])
    .mockRejectedValue(new TypeError('Network unavailable'));
  apiDelete.mockRejectedValue(
    Object.assign(new Error('Marker not found'), { status: 404 })
  );
  const { result } = renderMarkers();
  await waitFor(() => expect(result.current.markers).toEqual([marker]));

  await act(() => result.current.removeMarker(marker.id));
  await waitFor(() => expect(result.current.markers).toEqual([]));
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('discards a list request started before a confirmed deletion', async () => {
  cachePersonalMarkers(1, [marker], 'Bearer 1');
  let respond;
  apiGet
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          respond = resolve;
        })
    )
    .mockRejectedValue(new TypeError('Network unavailable'));
  const { result } = renderMarkers();
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(1));

  await act(() => result.current.removeMarker(marker.id));
  await act(async () => respond([serverMarker]));
  await waitFor(() => expect(result.current.markers).toEqual([]));
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('does not publish the previous account’s response after a session change', async () => {
  let respond;
  apiGet.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        respond = resolve;
      })
  );
  const { result, rerender } = renderMarkers();
  await waitFor(() => expect(apiGet).toHaveBeenCalled());

  setAccount(2);
  rerender(2);
  await act(async () => respond([serverMarker]));
  expect(result.current.markers).toEqual([]);
  expect(readPersonalMarkers(1)).toEqual([]);
  expect(readPersonalMarkers(2)).toEqual([]);
});

it('does not apply an in-flight write to the next account', async () => {
  let respond;
  apiPut.mockImplementation(
    () =>
      new Promise(resolve => {
        respond = resolve;
      })
  );
  const { result, rerender } = renderMarkers();
  let write;
  act(() => {
    write = result.current.addMarker(marker).catch(error => error);
  });
  await waitFor(() => expect(apiPut).toHaveBeenCalledTimes(1));

  setAccount(2);
  rerender(2);
  await act(async () => {
    respond(serverMarker);
    expect(await write).toBeInstanceOf(Error);
  });
  expect(result.current.markers).toEqual([]);
  expect(readPersonalMarkers(2)).toEqual([]);
});

it('uses the same validation online and in the offline snapshot', async () => {
  apiGet.mockResolvedValue([
    serverMarker,
    null,
    { ...serverMarker, id: 'invalid' },
    { ...serverMarker, latitude: '45.5' },
    { ...serverMarker, latitude: 91 },
    { ...serverMarker, longitude: -181 }
  ]);
  const page = renderMarkers();
  await waitFor(() => expect(page.result.current.markers).toEqual([marker]));
  expect(readPersonalMarkers(1)).toEqual([marker]);
  page.unmount();
  online.mockReturnValue(false);
  expect(renderMarkers().result.current.markers).toEqual([marker]);
});

it('keeps the last snapshot when the server returns a non-array list', async () => {
  cachePersonalMarkers(1, [marker], 'Bearer 1');
  apiGet.mockResolvedValue({ markers: [serverMarker] });
  const { result, client } = renderMarkers();
  await waitFor(() =>
    expect(client.getQueryCache().getAll()[0].state.error).toEqual(
      new Error('Invalid personal marker list')
    )
  );
  expect(result.current.markers).toEqual([marker]);
  expect(readPersonalMarkers(1)).toEqual([marker]);
});

it('does not publish an invalid PUT response', async () => {
  apiPut.mockResolvedValue({ ...serverMarker, longitude: null });
  const { result } = renderMarkers();
  await act(async () => {
    await expect(result.current.addMarker(marker)).rejects.toThrow(
      'Invalid personal marker response'
    );
  });
  expect(result.current.markers).toEqual([]);
  expect(readPersonalMarkers(1)).toEqual([]);
});

it('refetches on focus only when the confirmed list is stale', async () => {
  apiGet.mockResolvedValue([serverMarker]);
  const { client } = renderMarkers();
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(1));
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  expect(apiGet).toHaveBeenCalledTimes(1);
  client
    .getQueryCache()
    .getAll()[0]
    .setState({
      dataUpdatedAt: Date.now() - 31000
    });
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(2));
});

it('signs out the current account on 401 and silently cancels the write', async () => {
  apiPut.mockRejectedValue(
    Object.assign(new Error('Unauthorized'), { status: 401 })
  );
  const { result } = renderMarkers();
  await act(async () => {
    await expect(result.current.addMarker(marker)).rejects.toBeInstanceOf(
      CancelledError
    );
  });
  expect(postLogout).toHaveBeenCalledExactlyOnceWith();
  expect(store.dispatch).toHaveBeenCalledWith({ type: 'LOGOUT' });
  expect(readPersonalMarkers(1)).toEqual([]);
});
