export const SEARCH_URL_KEY = 'gcSearch';
export const SEARCH_VIEW_KEY = 'gcView';

const isFilter = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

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
    ![20, 100, 200].includes(parsed.size) ||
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
      ...parsed.filter,
      ...Object.fromEntries(lockedFilter.map(key => [key, initialFilter[key]]))
    }
  };
};
