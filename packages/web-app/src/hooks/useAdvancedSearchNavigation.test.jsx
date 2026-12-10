import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';

import { serializeSearch } from '@/utils/advancedSearchNavigation';
import { createTestQueryClient } from '@/test/renderWithProviders';
import * as apiClient from '@/api/client';
import * as searchStore from './queries/useAdvancedSearch';
import useAdvancedSearchNavigation from './useAdvancedSearchNavigation';
import {
  getAdvancedSearchState,
  refineAdvancedSearch,
  resetAdvancedSearch,
  startAdvancedSearch,
  useAdvancedSearch
} from './queries/useAdvancedSearch';

const initialFilter = {};
const lockedFilter = [];
const Wrapper = ({ children }) => (
  <MemoryRouter initialEntries={['/ui/documents']}>{children}</MemoryRouter>
);
const useNavigation = () => ({
  ...useAdvancedSearchNavigation('documents', initialFilter, lockedFilter),
  location: useLocation(),
  navigate: useNavigate()
});

beforeEach(() => {
  localStorage.clear();
  resetAdvancedSearch();
});
afterEach(() => resetAdvancedSearch());

it('keeps omitted filters stable and subscribes only once across rerenders', () => {
  const start = vi.spyOn(searchStore, 'startAdvancedSearch');
  const subscribe = vi.spyOn(searchStore, 'subscribeAdvancedSearch');
  const { result, rerender, unmount } = renderHook(
    () => useAdvancedSearchNavigation('documents'),
    { wrapper: Wrapper }
  );
  const restored = result.current.initialSearch;
  rerender();
  rerender();
  expect(result.current.initialSearch).toBe(restored);
  expect(start).toHaveBeenCalledOnce();
  expect(subscribe).toHaveBeenCalledOnce();
  unmount();
  start.mockRestore();
  subscribe.mockRestore();
});

it('writes applied search and page changes to the URL, retaining the chosen view', async () => {
  const { result } = renderHook(useNavigation, { wrapper: Wrapper });
  act(() =>
    startAdvancedSearch({
      entity: 'documents',
      query: 'karst',
      filter: {},
      size: 20
    })
  );
  await waitFor(() =>
    expect(
      new URLSearchParams(result.current.location.search).get('gcSearch')
    ).toContain('karst')
  );
  act(() => result.current.onViewModeChange('cards'));
  act(() =>
    refineAdvancedSearch({
      ...getAdvancedSearchState().params,
      page: 3,
      sort: 'datePublication:desc'
    })
  );
  await waitFor(() => expect(result.current.initialSearch.page).toBe(3));
  expect(result.current.viewMode).toBe('cards');
  act(() => result.current.navigate(-1));
  expect(getAdvancedSearchState().params.page).toBe(3);
});

it('restores a URL entry instead of replacing it with the previous singleton query', async () => {
  const { result } = renderHook(useNavigation, { wrapper: Wrapper });
  const restored = {
    entity: 'documents',
    query: 'cave',
    filter: { hasFiles: true },
    page: 5,
    size: 100,
    sort: 'datePublication:desc',
    matchAllFields: false
  };
  act(() =>
    result.current.navigate(
      `/ui/documents?gcSearch=${encodeURIComponent(serializeSearch(restored))}&gcView=table`
    )
  );
  await waitFor(() =>
    expect(getAdvancedSearchState().params).toEqual(restored)
  );
  expect(result.current.initialSearch.query).toBe('cave');
  expect(result.current.viewMode).toBe('table');
});

it('replaces refinements but keeps submitted criteria and detail navigation in history', async () => {
  const { result } = renderHook(useNavigation, { wrapper: Wrapper });
  const params = { entity: 'documents', query: 'first', filter: {}, size: 20 };
  act(() => startAdvancedSearch(params));
  await waitFor(() => expect(result.current.initialSearch.query).toBe('first'));
  act(() => startAdvancedSearch({ ...params, query: 'second' }));
  await waitFor(() =>
    expect(result.current.initialSearch.query).toBe('second')
  );
  act(() =>
    refineAdvancedSearch({ ...getAdvancedSearchState().params, page: 2 })
  );
  await waitFor(() => expect(result.current.initialSearch.page).toBe(2));
  act(() => result.current.navigate('/ui/documents/42'));
  act(() => result.current.navigate(-1));
  await waitFor(() => expect(result.current.initialSearch.page).toBe(2));
  act(() => result.current.navigate(-1));
  await waitFor(() => expect(result.current.initialSearch.query).toBe('first'));
});

it('fetches once per page change without rewriting equivalent URL defaults or filter order', async () => {
  const client = createTestQueryClient();
  const apiPost = vi
    .spyOn(apiClient, 'apiPost')
    .mockResolvedValue({ results: [] });
  const params = {
    entity: 'documents',
    query: 'cave',
    filter: { title: 'Cave', hasFiles: false },
    size: 20
  };
  startAdvancedSearch(params);
  const wrapper = ({ children }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[
          `/ui/documents?gcSearch=${encodeURIComponent(serializeSearch(params))}`
        ]}>
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  );
  const { result, unmount } = renderHook(
    () => ({
      ...useNavigation(),
      ...useAdvancedSearch()
    }),
    { wrapper }
  );
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const changePage = async page => {
    act(() =>
      refineAdvancedSearch({
        ...params,
        filter: { hasFiles: false, title: 'Cave' },
        page
      })
    );
    await waitFor(() => expect(result.current.initialSearch.page).toBe(page));
    await waitFor(() => expect(result.current.isFetching).toBe(false));
  };
  await changePage(2);
  await changePage(3);
  expect(apiPost).toHaveBeenCalledTimes(3);
  expect(apiPost.mock.calls.map(([, request]) => request.page ?? 1)).toEqual([
    1, 2, 3
  ]);
  unmount();
  client.clear();
  apiPost.mockRestore();
});
