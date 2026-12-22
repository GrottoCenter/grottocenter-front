// Query key factories — the single source of truth for cache invalidation.
//
// Keys are built here rather than inlined at the useQuery call site so that a
// mutation can invalidate a whole domain (`caveKeys.all`) or one entity
// (`caveKeys.detail(id)`) without a consumer guessing the array shape. Adding a
// key means adding it here first.
//
// Convention: `all` is the domain prefix, and every other entry extends it, so
// invalidating the prefix invalidates everything below it.

/** Static reference lists — fetched once per session, never invalidated. */
export const referenceKeys = {
  all: ['reference'],
  fileFormats: () => [...referenceKeys.all, 'fileFormats'],
  licenses: () => [...referenceKeys.all, 'licenses'],
  documentTypes: () => [...referenceKeys.all, 'documentTypes'],
  identifierTypes: () => [...referenceKeys.all, 'identifierTypes'],
  subjects: () => [...referenceKeys.all, 'subjects'],
  languages: () => [...referenceKeys.all, 'languages'],
  projections: () => [...referenceKeys.all, 'projections']
};

// Entity keys. Each `detail(id)` key is what a mutation invalidates to force a
// refetch of the parent entity when it (or one of its children — descriptions,
// riggings, locations, …) changes. Options are appended when the same detail
// has to be cached under different shapes (documents with `requireUpdate` fetch
// a snapshot the moderator can act on — different payload, different key).

const normalizeId = id => (id == null ? id : String(id));

const detailKey = domain => (id, opts) => {
  // Route params are strings while API payloads generally expose numeric ids.
  // A single representation keeps mutations and page queries on the same cache
  // entry (`42` and `'42'` identify the same entity).
  const key = [domain, 'detail', normalizeId(id)];
  if (opts !== undefined) key.push(opts);
  return key;
};

export const documentKeys = {
  all: ['document'],
  detail: detailKey('document'),
  children: id => [...documentKeys.all, 'children', id],
  list: criteria => [...documentKeys.all, 'list', criteria],
  missingPdfOffsets: types => [
    ...documentKeys.all,
    'missingPdfOffsets',
    'thousandDocumentChunks',
    types
  ]
};

export const massifKeys = {
  all: ['massif'],
  list: criteria => [...massifKeys.all, 'list', criteria],
  detail: detailKey('massif')
};

export const caveKeys = {
  all: ['cave'],
  list: criteria => [...caveKeys.all, 'list', criteria],
  detail: detailKey('cave')
};

export const entranceKeys = {
  all: ['entrance'],
  list: criteria => [...entranceKeys.all, 'list', criteria],
  detail: detailKey('entrance'),
  // Detail invalidation/removal must also cover the popup's partial response.
  featuredImage: id => [...entranceKeys.detail(id), 'featuredImage']
};

// Featured images share the detail prefix but have a fourth key segment.
export const isEntranceDetailQuery = ({ queryKey }) =>
  queryKey.length === 3 &&
  queryKey[0] === 'entrance' &&
  queryKey[1] === 'detail';

export const pointKeys = {
  all: ['point'],
  details: ['point', 'detail'],
  list: criteria => [...pointKeys.all, 'list', criteria],
  suggestions: criteria => [...pointKeys.all, 'suggestions', criteria],
  // #1696 / grottocenter-api#1978: remove legacyCaveId from the argument
  // and the normalized object. Keep both public IDs to separate caches.
  associated: ({ entranceId, networkId, legacyCaveId, page, size }) => [
    ...pointKeys.all,
    'associated',
    {
      entranceId: normalizeId(entranceId),
      networkId: normalizeId(networkId),
      legacyCaveId: normalizeId(legacyCaveId),
      page,
      size
    }
  ],
  coordinates: () => [...pointKeys.all, 'coordinates', { underground: false }],
  documents: (id, criteria) => [...pointKeys.detail(id), 'documents', criteria],
  drawings: ['point', 'drawing'],
  drawing: id => [...pointKeys.drawings, normalizeId(id)],
  positions: id => [...pointKeys.detail(id), 'positions'],
  detail: detailKey('point')
};

export const personKeys = {
  all: ['person'],
  duplicates: ['person', 'authorDuplicates'],
  detail: detailKey('person')
};

export const organizationKeys = {
  all: ['organization'],
  list: criteria => ['organization', 'list', criteria],
  detail: detailKey('organization'),
  duplicates: ['organization', 'duplicates']
};

export const countryKeys = {
  all: ['country'],
  detail: detailKey('country')
};

// Region details are keyed on (countryId, regionId): the API path is
// nested (/countries/:c/regions/:r), and two countries can host the same
// short regionId. detailKey composes them into an array-form id.
export const regionKeys = {
  all: ['region'],
  detail: (countryId, regionId) => ['region', 'detail', countryId, regionId]
};

// Revision history for any versioned entity. Keyed on the parent (typeId,
// typeName) and the two options that switch the endpoint's shape.
export const snapshotKeys = {
  all: ['snapshot'],
  list: (typeId, typeName, opts) => ['snapshot', 'list', typeName, typeId, opts]
};

// Per-user notifications. The unread counter shares the domain so
// invalidating notificationKeys.all after a read refreshes list + menu +
// counter in one call.
export const notificationKeys = {
  all: ['notification'],
  list: opts => ['notification', 'list', opts],
  menu: opts => ['notification', 'menu', opts],
  unreadCount: () => ['notification', 'unreadCount']
};

// Public, paginated guideline catalogue. Kept separate from the parent-entity
// detail caches because this list has its own pagination lifecycle.
export const guidelineKeys = {
  all: ['guideline'],
  list: opts => ['guideline', 'list', opts],
  detail: detailKey('guideline')
};

// Moderator queue counters. Two independent endpoints, one domain root so a
// single invalidateQueries({ queryKey: countKeys.all }) refreshes both after
// a moderator processes an item.
export const countKeys = {
  all: ['count'],
  pendingDocuments: () => ['count', 'pendingDocuments'],
  duplicates: () => ['count', 'duplicates']
};

// Per-user country/region/massif subscriptions. Every subscribe/unsubscribe
// mutation invalidates subscriptionKeys.all so the list refetches without
// hand-written reducer patching.
export const subscriptionKeys = {
  all: ['subscription'],
  list: caverId => ['subscription', 'list', caverId]
};

// Direct messages (private inbox). unreadCount is a sibling of the two lists
// so a mutation that lands a message (send / open a conversation for reading)
// can invalidateQueries({ queryKey: messageKeys.all }) and refresh everything
// with one call.
export const messageKeys = {
  all: ['message'],
  conversations: opts => ['message', 'conversations', opts],
  conversationForRecipient: id => ['message', 'conversationForRecipient', id],
  messages: (conversationId, opts) => [
    'message',
    'messages',
    conversationId,
    opts
  ],
  unreadCount: () => ['message', 'unreadCount']
};

// Moderator DB export + document validation. Everything under this root
// invalidates together — validating documents refreshes the pending count
// and the validation queue in a single call.
export const moderationKeys = {
  all: ['moderation'],
  dbExport: () => ['moderation', 'dbExport']
};

// Async CSV import batch job — polled from useJobStatus with refetchInterval
// until status becomes terminal (completed / failed). Batch ids are never
// reused, so a single detail-style key is enough.
export const importKeys = {
  all: ['import'],
  batch: batchId => ['import', 'batch', batchId]
};

// Duplicate rows queued in the moderator import queue. Keyed by (type, id)
// for detail and (type, criteria) for the paginated list so a delete
// invalidates both — the list refetches with the row removed and any open
// duplicate handler picks up the fresh state.
export const duplicateKeys = {
  all: ['duplicate'],
  list: (type, criteria) => ['duplicate', 'list', type, criteria],
  detail: (type, id) => ['duplicate', 'detail', type, id]
};

// Homepage / admin content lists — mostly one-shot GETs that back the
// carousels, cards and admin queues. Grouped under a shared root so a global
// "invalidate all admin lists" is a single call.
export const listKeys = {
  all: ['list'],
  recentChanges: options => ['list', 'recentChanges', options],
  partnersCarousel: () => ['list', 'partnersCarousel'],
  randomEntrance: () => ['list', 'randomEntrance'],
  latestBlogNews: url => ['list', 'latestBlogNews', url],
  bannedCavers: () => ['list', 'bannedCavers'],
  invalidEmailCavers: () => ['list', 'invalidEmailCavers'],
  groups: () => ['list', 'groups']
};

// Cross-entity full-text + faceted search backing the /search page and the
// SearchDocumentForm/SearchOrganizationForm/SearchCaveForm dialogs. Only one
// search is active app-wide at a time (matches the pre-migration global
// reducer state), so `results(params)` is the only key.
export const advancedSearchKeys = {
  all: ['advancedSearch'],
  // Forms can omit the first page, while card accumulation looks it up by number.
  results: params => [
    'advancedSearch',
    'results',
    params ? { ...params, page: params.page ?? 1 } : params
  ]
};

// Autocomplete-style search backing the AppBar quick lookup and the entity
// autocomplete inputs across the app. Each caller passes its own criteria
// (query + entities + filter), so parallel autocompletes never clobber each
// other — cached per criteria object.
export const quicksearchKeys = {
  all: ['quicksearch'],
  results: criteria => ['quicksearch', 'results', criteria]
};

// Current user's own account payload — one entry app-wide, keyed only by
// domain root. Any mutation that touches the caller's account fields
// (useUpdateAccount, MFA verify, MFA reset, …) invalidates this key.
export const accountKeys = {
  all: ['account'],
  current: () => ['account', 'current'],
  notificationPreferences: () => ['account', 'notificationPreferences'],
  personalMarkers: userId => ['account', 'personalMarkers', userId]
};

export const avatarMutationKeys = {
  account: () => [...accountKeys.all, 'avatar'],
  organization: id => [...organizationKeys.detail(id), 'avatar']
};

// Substance autocomplete backing the observation-import wizard's sensor
// configuration form. Keyed on the (trimmed) search term so parallel typing
// in different sensors keeps its own cache.
export const substanceKeys = {
  all: ['substance'],
  search: term => ['substance', 'search', term]
};

// Preview of how many entrances would be affected by marking a massif as
// sensitive. Read-only imperative check used before a moderator confirms the
// action; keyed on the massif id to deduplicate concurrent requests.
export const massifPreviewKeys = {
  all: ['massifPreview'],
  sensitive: massifId => ['massifPreview', 'sensitive', normalizeId(massifId)]
};

// Short-lived SSO tokens for the BI dashboard. Not cached under a stable key
// on purpose — every openBi() call needs a fresh token, and useOpenBi uses
// the mutation form so no cache entry survives.

// Homepage aggregate counters + per-entity statistics blocks. All are
// long-cache-friendly aggregate reads.
export const statsKeys = {
  all: ['stats'],
  dynamicNumber: type => ['stats', 'dynamicNumber', type],
  cumulatedLength: () => ['stats', 'cumulatedLength'],
  country: countryId => ['stats', 'country', countryId],
  region: (countryId, regionId) => ['stats', 'region', countryId, regionId],
  massif: massifId => ['stats', 'massif', massifId]
};
