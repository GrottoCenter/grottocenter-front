import {
  SEARCH_FILTER_DEFAULTS,
  SEARCH_PAGE_SIZE_OPTIONS
} from './advancedSearchConfig';

export const SEARCH_URL_KEY = 'gcSearch';
export const SEARCH_VIEW_KEY = 'gcView';

const isFilter = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isFilterValue = (key, value, initialValue) => {
  if (
    ['hasFiles', 'cave.isDiving', 'isTouristic', 'dangerPollution'].includes(
      key
    )
  )
    return value === null || value === '' || typeof value === 'boolean';
  if (typeof initialValue === 'string') return typeof value === 'string';
  if (typeof initialValue === 'number')
    return typeof value === 'number' && Number.isFinite(value);
  if (value === null) return true;
  if (key === 'massifs.id')
    return typeof value === 'number' && Number.isFinite(value);
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every(number => typeof number === 'number' && Number.isFinite(number))
  );
};

export const serializeSearch = params =>
  JSON.stringify({
    query: params.query ?? '',
    filter: Object.fromEntries(
      Object.entries(params.filter ?? {}).sort(([a], [b]) => a.localeCompare(b))
    ),
    matchAllFields: params.matchAllFields ?? true,
    page: params.page ?? 1,
    size: params.size,
    sort: params.sort ?? ''
  });

export const restoreSearch = (
  search,
  entity,
  initialFilter,
  defaultSize,
  lockedFilter = []
) => {
  const filterDefaults = {
    ...SEARCH_FILTER_DEFAULTS[entity],
    ...initialFilter
  };
  const initial = {
    entity,
    query: '',
    filter: initialFilter,
    matchAllFields: true,
    page: 1,
    size: defaultSize,
    sort: ''
  };
  const serialized = new URLSearchParams(search).get(SEARCH_URL_KEY);
  if (!serialized) return initial;
  let parsed;
  try {
    parsed = JSON.parse(serialized);
  } catch (error) {
    console.warn('Cannot restore search: invalid search URL.', error);
    return initial;
  }
  if (
    !isFilter(parsed) ||
    typeof parsed.query !== 'string' ||
    !isFilter(parsed.filter) ||
    typeof parsed.matchAllFields !== 'boolean' ||
    !Number.isSafeInteger(parsed.page) ||
    parsed.page < 1 ||
    !SEARCH_PAGE_SIZE_OPTIONS.includes(parsed.size) ||
    typeof parsed.sort !== 'string' ||
    (parsed.sort !== '' && !/^[\w.]+:(asc|desc)$/.test(parsed.sort))
  ) {
    console.warn('Cannot restore search: unsupported search URL parameters.');
    return initial;
  }
  return {
    ...initial,
    query: parsed.query,
    matchAllFields: parsed.matchAllFields,
    page: parsed.page,
    size: parsed.size,
    sort: parsed.sort,
    entity,
    filter: {
      ...Object.fromEntries(
        Object.entries(parsed.filter).filter(
          ([key, value]) =>
            Object.hasOwn(filterDefaults, key) &&
            isFilterValue(key, value, filterDefaults[key])
        )
      ),
      ...Object.fromEntries(
        lockedFilter
          .filter(key => Object.hasOwn(filterDefaults, key))
          .map(key => [key, filterDefaults[key]])
      )
    }
  };
};
