import { useEffect, useMemo, useRef } from 'react';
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

const EMPTY_FILTER = {};
const EMPTY_LOCKED_FILTER = [];

const useAdvancedSearchNavigation = (
  entityType,
  initialFilter = EMPTY_FILTER,
  lockedFilter = EMPTY_LOCKED_FILTER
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
  const currentLocation = useRef(location);
  currentLocation.current = location;

  useEffect(() => {
    const previous = getAdvancedSearchState().params;
    if (
      previous?.entity === entityType &&
      serializeSearch(previous) === serializeSearch(restored)
    )
      return;
    const isSameQuery =
      previous?.entity === entityType &&
      previous.query === restored.query &&
      serializeSearch({ filter: previous.filter }) ===
        serializeSearch({ filter: restored.filter }) &&
      (previous.matchAllFields ?? true) === restored.matchAllFields;
    if (isSameQuery) refineAdvancedSearch(restored);
    else startAdvancedSearch(restored);
  }, [entityType, restored]);

  useEffect(
    () =>
      subscribeAdvancedSearch(({ params }) => {
        if (params?.entity !== entityType) return;
        const { current } = currentLocation;
        const applied = restoreSearch(
          current.search,
          entityType,
          initialFilter,
          getStoredRowsPerPage(),
          lockedFilter
        );
        const isSameCriteria =
          serializeSearch({ ...params, page: 1, size: 20, sort: '' }) ===
          serializeSearch({ ...applied, page: 1, size: 20, sort: '' });
        const search = new URLSearchParams(current.search);
        search.set(SEARCH_URL_KEY, serializeSearch(params));
        search.set(SEARCH_VIEW_KEY, viewMode);
        if (
          search.toString() !== new URLSearchParams(current.search).toString()
        ) {
          navigate(
            { pathname: current.pathname, search: `?${search}` },
            {
              replace:
                isSameCriteria ||
                !new URLSearchParams(current.search).has(SEARCH_URL_KEY)
            }
          );
        }
      }),
    [entityType, initialFilter, lockedFilter, navigate, viewMode]
  );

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
