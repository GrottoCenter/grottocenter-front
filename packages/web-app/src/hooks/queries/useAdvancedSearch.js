import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  keepPreviousData,
  useQuery,
  useQueryClient
} from '@tanstack/react-query';

import { MAX_SEARCH_CARD_ROWS } from '@/utils/advancedSearchConfig';
import { advancedSearchUrl } from '../../conf/apiRoutes';
import { apiPost } from '../../api/client';
import { advancedSearchKeys } from '../../api/queryKeys';
import { STALE } from '../../conf/queryClient';
import { useOnlineStatus } from '../useOnlineStatus';

// Small pub/sub for the "currently displayed" search params. Forms submit
// params via startAdvancedSearch/refineAdvancedSearch; SearchResults reads
// them and re-fetches. Module-scope because only one advanced search is
// active app-wide at a time — matches the pre-migration global reducer
// state, so no context provider is needed at the tree root.
const INITIAL = { params: null, isNewQuery: false };
let state = INITIAL;
const listeners = new Set();
const emit = next => {
  state = next;
  listeners.forEach(l => l());
};
const subscribe = cb => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const getSnapshot = () => state;
const getServerSnapshot = () => INITIAL;

export const getAdvancedSearchState = getSnapshot;
export const subscribeAdvancedSearch = callback =>
  subscribe(() => callback(getSnapshot()));

// Fresh form submission: bumps isNewQuery so DesktopEntityTable/MobileEntityList
// reset their page/sort/selection effect (matches the legacy behaviour that
// FETCH_ADVANCEDSEARCH with isNewQuery=true drove).
export const startAdvancedSearch = params => emit({ params, isNewQuery: true });

// Pagination / sort continuation on the same submitted search — keeps the
// table state stable.
export const refineAdvancedSearch = params =>
  emit({ params, isNewQuery: false });

// Clears the current search — called by form reset paths and mount cleanups.
export const resetAdvancedSearch = () => emit(INITIAL);

const useSearchState = () =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

/**
 * Shared query for the currently displayed advanced search. All forms feed
 * the same singleton — reading is decoupled from writing so the SearchResults
 * component can be mounted separately from the form.
 *
 * Keep visited pages long enough to restore cards after reading a detail page.
 * Freshness remains volatile; cache retention is independent of refetching.
 */
export const useAdvancedSearch = () => {
  const { params, isNewQuery } = useSearchState();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const query = useQuery({
    queryKey: advancedSearchKeys.results(params),
    queryFn: () => apiPost(advancedSearchUrl, params),
    // Searches use POST and cannot fall back to the service worker's GET cache.
    enabled: !!params?.entity && isOnline,
    // Pagination and sorting change the query key. Keep the current page in
    // place while its continuation loads so EntityTable is not unmounted and
    // does not lose its local page state. A genuinely new search deliberately
    // starts from its loading state and resets the table controls instead.
    placeholderData: isNewQuery ? undefined : keepPreviousData,
    staleTime: STALE.VOLATILE,
    gcTime: 30 * 60 * 1000
  });

  const loadedResults = useMemo(() => {
    if (!params || !query.data) return undefined;
    const pages = query.isPlaceholderData ? [] : [query.data.results ?? []];
    const firstPage = Math.max(
      1,
      (params.page ?? 1) -
        Math.ceil(MAX_SEARCH_CARD_ROWS / (params.size ?? 20)) +
        1
    );
    for (let page = (params.page ?? 1) - 1; page >= firstPage; page--) {
      const previous = queryClient.getQueryData(
        advancedSearchKeys.results({ ...params, page })
      );
      if (!previous) break;
      pages.unshift(previous.results ?? []);
    }
    if (!pages.length) return undefined;
    // Reuse cached pages on a view switch or return from a detail page. The
    // table still receives only its current page; cards keep their loaded prefix.
    return Array.from(
      new Map(pages.flat().map(row => [row.id, row])).values()
    ).slice(-MAX_SEARCH_CARD_ROWS);
  }, [params, query.data, query.isPlaceholderData, queryClient]);

  // The legacy reducer returned isNewQuery to false on
  // FETCH_ADVANCEDSEARCH_SUCCESS so the next form submit could flip it back
  // to true and re-fire the DesktopEntityTable reset effect. Match that
  // here, but keep it while an offline search is disabled or its retry paused.
  // Otherwise reconnecting would restore the previous search as placeholder data.
  useEffect(() => {
    if (
      isNewQuery &&
      state.params === params &&
      query.fetchStatus === 'idle' &&
      !query.isPending
    ) {
      emit({ ...state, isNewQuery: false });
    }
  }, [isNewQuery, params, query.fetchStatus, query.isPending]);

  return { ...query, isNewQuery, params, loadedResults };
};

export default useAdvancedSearch;
