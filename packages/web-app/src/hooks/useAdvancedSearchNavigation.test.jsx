import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';

import { serializeSearch } from '@/utils/advancedSearchNavigation';
import useAdvancedSearchNavigation from './useAdvancedSearchNavigation';
import {
  getAdvancedSearchState,
  refineAdvancedSearch,
  resetAdvancedSearch,
  startAdvancedSearch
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
  await waitFor(() => expect(getAdvancedSearchState().params.page).toBe(1));
  expect(result.current.viewMode).toBe('cards');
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
