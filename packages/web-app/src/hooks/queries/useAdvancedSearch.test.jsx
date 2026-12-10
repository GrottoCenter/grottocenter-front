import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager
} from '@tanstack/react-query';
import PropTypes from 'prop-types';

import productionQueryClient from '@/conf/queryClient';
import { advancedSearchKeys } from '@/api/queryKeys';
import { createTestQueryClient } from '../../test/renderWithProviders';
import {
  useAdvancedSearch,
  startAdvancedSearch,
  refineAdvancedSearch,
  resetAdvancedSearch
} from './useAdvancedSearch';
import * as apiClient from '../../api/client';

// The singleton state lives at module scope; every test must reset it
// through the exported resetter, otherwise a previous case's `params` leaks
// in and enables the query on mount.
const makeWrapper = client => {
  const Wrapper = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  Wrapper.propTypes = { children: PropTypes.node };
  return Wrapper;
};

describe('useAdvancedSearch (module singleton semantics)', () => {
  let queryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    resetAdvancedSearch();
    vi.spyOn(apiClient, 'apiPost').mockResolvedValue({ results: [] });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    resetAdvancedSearch();
    vi.restoreAllMocks();
  });

  it('is disabled until startAdvancedSearch supplies params with an entity', () => {
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });
    expect(result.current.params).toBe(null);
    expect(apiClient.apiPost).not.toHaveBeenCalled();
  });

  it('fires the query with isNewQuery=true after startAdvancedSearch', async () => {
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });

    act(() => {
      startAdvancedSearch({ entity: 'cave', name: 'test' });
    });

    await waitFor(() => {
      expect(apiClient.apiPost).toHaveBeenCalledTimes(1);
    });
    expect(result.current.params).toEqual({ entity: 'cave', name: 'test' });
    // isNewQuery flips back to false via the effect once fetching settles,
    // matching the legacy reducer's FETCH_ADVANCEDSEARCH_SUCCESS behaviour.
    await waitFor(() => {
      expect(result.current.isNewQuery).toBe(false);
    });
  });

  it('refineAdvancedSearch keeps isNewQuery=false so table state is not reset', async () => {
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });

    act(() => {
      refineAdvancedSearch({ entity: 'cave', name: 'a', page: 2 });
    });

    await waitFor(() => {
      expect(result.current.params).toEqual({
        entity: 'cave',
        name: 'a',
        page: 2
      });
    });
    expect(result.current.isNewQuery).toBe(false);
  });

  it('restores loaded cards from cached pages and replaces them after sorting', async () => {
    apiClient.apiPost.mockImplementation((_url, params) =>
      Promise.resolve({
        results: [{ id: params.sort ? 3 : params.page }],
        totalResults: 100
      })
    );
    const wrapper = makeWrapper(queryClient);
    const first = renderHook(() => useAdvancedSearch(), { wrapper });
    const params = { entity: 'documents', page: 1, size: 20, sort: '' };
    act(() => startAdvancedSearch(params));
    await waitFor(() =>
      expect(first.result.current.loadedResults).toEqual([{ id: 1 }])
    );
    act(() => refineAdvancedSearch({ ...params, page: 2 }));
    await waitFor(() =>
      expect(first.result.current.loadedResults).toEqual([{ id: 1 }, { id: 2 }])
    );
    first.unmount();
    const returned = renderHook(() => useAdvancedSearch(), { wrapper });
    expect(returned.result.current.loadedResults).toEqual([
      { id: 1 },
      { id: 2 }
    ]);
    act(() => refineAdvancedSearch({ ...params, sort: 'title:desc' }));
    await waitFor(() =>
      expect(returned.result.current.loadedResults).toEqual([{ id: 3 }])
    );
  });

  it('keeps the current results while a refined page is loading', async () => {
    const firstPage = {
      results: [{ id: 1, name: 'First page' }],
      totalResults: 5609
    };
    const secondPage = {
      results: [{ id: 201, name: 'Second page' }],
      totalResults: 5609
    };
    let resolveSecondPage;
    apiClient.apiPost.mockResolvedValueOnce(firstPage).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveSecondPage = resolve;
        })
    );

    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });

    act(() => {
      startAdvancedSearch({ entity: 'documents', page: 1, size: 200 });
    });
    await waitFor(() => {
      expect(result.current.data).toEqual(firstPage);
    });

    act(() => {
      refineAdvancedSearch({ entity: 'documents', page: 2, size: 200 });
    });
    await waitFor(() => {
      expect(apiClient.apiPost).toHaveBeenCalledTimes(2);
    });

    expect(result.current.data).toEqual(firstPage);
    expect(result.current.isPlaceholderData).toBe(true);

    await act(async () => {
      resolveSecondPage(secondPage);
    });
    await waitFor(() => {
      expect(result.current.data).toEqual(secondPage);
    });
    expect(result.current.isPlaceholderData).toBe(false);
  });

  it('retains earlier cards after more than a minute on a detail page', async () => {
    const params = { entity: 'documents', page: 1, size: 20 };
    apiClient.apiPost.mockImplementation((_url, request) =>
      Promise.resolve({ results: [{ id: request.page }] })
    );
    const wrapper = makeWrapper(queryClient);
    const first = renderHook(() => useAdvancedSearch(), { wrapper });
    act(() => startAdvancedSearch(params));
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    vi.useFakeTimers();
    act(() => refineAdvancedSearch({ ...params, page: 2 }));
    await act(async () => vi.advanceTimersByTimeAsync(10));
    first.unmount();
    await act(async () => vi.advanceTimersByTimeAsync(61 * 1000));
    expect(
      queryClient.getQueryData(advancedSearchKeys.results(params))
    ).toEqual({
      results: [{ id: 1 }]
    });
    vi.useRealTimers();
    const returned = renderHook(() => useAdvancedSearch(), { wrapper });
    expect(returned.result.current.loadedResults).toEqual([
      { id: 1 },
      { id: 2 }
    ]);
  });

  it('bounds cached page reconstruction and preserves the current page within 600 cards', () => {
    const params = { entity: 'documents', page: 100, size: 200 };
    for (const page of [97, 98, 99, 100]) {
      queryClient.setQueryData(
        advancedSearchKeys.results({ ...params, page }),
        {
          results: Array.from({ length: 200 }, (_, index) => ({
            id: page * 200 + index
          }))
        }
      );
    }
    const getQueryData = vi.spyOn(queryClient, 'getQueryData');
    startAdvancedSearch(params);
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });
    expect(result.current.loadedResults).toHaveLength(600);
    expect(result.current.loadedResults[0].id).toBe(98 * 200);
    expect(result.current.loadedResults.at(-1).id).toBe(100 * 200 + 199);
    expect(getQueryData.mock.calls.map(([key]) => key)).toEqual([
      advancedSearchKeys.results({ ...params, page: 99 }),
      advancedSearchKeys.results({ ...params, page: 98 })
    ]);
  });

  it('shares state across two independent consumers (singleton contract)', async () => {
    const wrapper = makeWrapper(queryClient);
    const a = renderHook(() => useAdvancedSearch(), { wrapper });
    const b = renderHook(() => useAdvancedSearch(), { wrapper });

    act(() => {
      startAdvancedSearch({ entity: 'entrance' });
    });

    await waitFor(() => {
      expect(a.result.current.params).toEqual({ entity: 'entrance' });
      expect(b.result.current.params).toEqual({ entity: 'entrance' });
    });
  });
});

describe('useAdvancedSearch offline lifecycle', () => {
  let queryClient;
  let onlineStatus;

  const setConnectivity = isOnline => {
    onlineStatus.mockReturnValue(isOnline);
    act(() => {
      window.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
    });
  };

  beforeEach(() => {
    onlineManager.setOnline(true);
    onlineStatus = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          ...productionQueryClient.getDefaultOptions().queries,
          retryDelay: 0,
          gcTime: Infinity
        }
      }
    });
    resetAdvancedSearch();
    vi.spyOn(apiClient, 'apiPost').mockResolvedValue({ results: [] });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    resetAdvancedSearch();
    onlineManager.setOnline(true);
    vi.restoreAllMocks();
  });

  it.each(['entrances', 'documents'])(
    'defers an offline %s search until reconnection, even if Query thinks it is online',
    async entity => {
      onlineStatus.mockReturnValue(false);
      const params = { entity, query: 'test', page: 1 };
      startAdvancedSearch(params);
      const { result } = renderHook(() => useAdvancedSearch(), {
        wrapper: makeWrapper(queryClient)
      });

      expect(onlineManager.isOnline()).toBe(true);
      expect(apiClient.apiPost).not.toHaveBeenCalled();
      expect(result.current.isNewQuery).toBe(true);

      setConnectivity(true);
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(apiClient.apiPost).toHaveBeenCalledExactlyOnceWith(
        expect.any(String),
        params
      );
      expect(result.current.isNewQuery).toBe(false);
    }
  );

  it('keeps cached results and defers offline refinements and new searches', async () => {
    const data = { results: [{ id: 1 }], totalResults: 40 };
    apiClient.apiPost.mockResolvedValue(data);
    startAdvancedSearch({ entity: 'entrances', page: 1 });
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });
    await waitFor(() => expect(result.current.data).toEqual(data));

    setConnectivity(false);
    expect(result.current.data).toEqual(data);

    act(() => refineAdvancedSearch({ entity: 'entrances', page: 2 }));
    // The view hides this placeholder offline while keeping its controls mounted.
    expect(result.current.data).toEqual(data);
    expect(result.current.isPlaceholderData).toBe(true);
    expect(apiClient.apiPost).toHaveBeenCalledTimes(1);

    act(() => startAdvancedSearch({ entity: 'entrances', query: 'new' }));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isNewQuery).toBe(true);

    setConnectivity(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.apiPost).toHaveBeenCalledTimes(2);
    expect(apiClient.apiPost).toHaveBeenLastCalledWith(expect.any(String), {
      entity: 'entrances',
      query: 'new'
    });
  });

  it('pauses an in-flight failure and resumes its retry once on reconnect', async () => {
    let rejectRequest;
    apiClient.apiPost.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectRequest = reject;
        })
    );
    startAdvancedSearch({ entity: 'documents', query: 'test' });
    const { result } = renderHook(() => useAdvancedSearch(), {
      wrapper: makeWrapper(queryClient)
    });
    await waitFor(() => expect(apiClient.apiPost).toHaveBeenCalledTimes(1));

    setConnectivity(false);
    act(() => rejectRequest(new TypeError('Failed to fetch')));
    await waitFor(() => expect(result.current.fetchStatus).toBe('paused'));
    expect(result.current.isNewQuery).toBe(true);
    expect(result.current.error).toBeNull();

    setConnectivity(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.apiPost).toHaveBeenCalledTimes(2);
    expect(result.current.isNewQuery).toBe(false);
  });
});
