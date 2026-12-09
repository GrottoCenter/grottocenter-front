import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

import { getStoredRowsPerPage } from '@/components/common/EntityTable';
import {
  restoreSearch,
  serializeSearch,
  SEARCH_URL_KEY,
  SEARCH_VIEW_KEY
} from '@/utils/advancedSearchNavigation';
import {
  getAdvancedSearchState,
  refineAdvancedSearch,
  startAdvancedSearch,
  subscribeAdvancedSearch
} from './queries/useAdvancedSearch';

const useAdvancedSearchNavigation = (
  entityType,
  initialFilter,
  lockedFilter
) => {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('md'));
  const restored = useMemo(
    () =>
      restoreSearch(
        location.search,
        entityType,
        initialFilter,
        getStoredRowsPerPage(),
        lockedFilter
      ),
    [location.search, entityType, initialFilter, lockedFilter]
  );
  const requestedView = new URLSearchParams(location.search).get(
    SEARCH_VIEW_KEY
  );
  const defaultView = isNarrow ? 'cards' : 'table';
  const viewMode = ['cards', 'table'].includes(requestedView)
    ? requestedView
    : defaultView;

  useEffect(() => {
    const previous = getAdvancedSearchState().params;
    const isSameQuery =
      previous?.entity === entityType &&
      previous.query === restored.query &&
      JSON.stringify(previous.filter ?? {}) ===
        JSON.stringify(restored.filter) &&
      (previous.matchAllFields ?? true) === restored.matchAllFields;
    if (isSameQuery) refineAdvancedSearch(restored);
    else startAdvancedSearch(restored);

    return subscribeAdvancedSearch(({ params }) => {
      if (params?.entity !== entityType) return;
      const search = new URLSearchParams(location.search);
      search.set(SEARCH_URL_KEY, serializeSearch(params));
      search.set(SEARCH_VIEW_KEY, viewMode);
      if (
        search.toString() !== new URLSearchParams(location.search).toString()
      ) {
        navigate(
          { pathname: location.pathname, search: `?${search}` },
          { replace: !new URLSearchParams(location.search).has(SEARCH_URL_KEY) }
        );
      }
    });
  }, [
    entityType,
    restored,
    location.pathname,
    location.search,
    navigate,
    viewMode
  ]);

  const onViewModeChange = nextView => {
    const search = new URLSearchParams(location.search);
    search.set(SEARCH_VIEW_KEY, nextView);
    navigate(
      { pathname: location.pathname, search: `?${search}` },
      { replace: true }
    );
  };

  return {
    initialSearch: restored,
    viewMode,
    onViewModeChange,
    scrollRestorationKey: location.key
  };
};

export default useAdvancedSearchNavigation;
