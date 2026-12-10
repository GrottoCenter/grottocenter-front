import { restoreSearch, serializeSearch } from './advancedSearchNavigation';

const params = {
  entity: 'documents',
  query: 'karst',
  filter: { hasFiles: true, 'authors.nickname': 'Alice' },
  matchAllFields: false,
  page: 4,
  size: 100,
  sort: 'datePublication:desc'
};

it('round-trips applied criteria, sorting and pagination without unrelated URL parameters', () => {
  const search = new URLSearchParams({
    gcSearch: serializeSearch(params),
    gcView: 'cards',
    reference: 'ignored'
  });
  expect(restoreSearch(`?${search}`, 'documents', {}, 20)).toEqual(params);
});

it('preserves locked references but allows editable default filters to change', () => {
  const search = new URLSearchParams({ gcSearch: serializeSearch(params) });
  expect(
    restoreSearch(
      `?${search}`,
      'documents',
      { 'authors.nickname': 'Bob' },
      20,
      ['authors.nickname']
    ).filter
  ).toEqual({
    hasFiles: true,
    'authors.nickname': 'Bob'
  });
  const all = { ...params, filter: {} };
  expect(
    restoreSearch(
      `?gcSearch=${encodeURIComponent(serializeSearch(all))}`,
      'organizations',
      { type: 'SPELEOLOGY' },
      20
    ).filter
  ).toEqual({});
});

it.each(['{', '{"page":-2}', JSON.stringify({ ...params, size: 100000 })])(
  'reports an invalid URL and restores usable defaults: %s',
  value => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      restoreSearch(
        `?gcSearch=${encodeURIComponent(value)}`,
        'documents',
        {},
        20
      )
    ).toMatchObject({ page: 1, size: 20, query: '' });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  }
);

it('discards unknown keys and invalid values without losing valid criteria or locked references', () => {
  const filter = {
    title: { unexpected: 'object' },
    hasFiles: false,
    'authors.nickname': ['invalid'],
    unsupported: true
  };
  expect(
    restoreSearch(
      `?gcSearch=${encodeURIComponent(serializeSearch({ ...params, filter }))}`,
      'documents',
      { 'authors.nickname': 'Locked author' },
      20,
      ['authors.nickname', 'unsupported']
    ).filter
  ).toEqual({ hasFiles: false, 'authors.nickname': 'Locked author' });
});

it('restores nullable booleans, finite numeric values and two-number entrance ranges', () => {
  const filter = {
    'cave.isDiving': false,
    'cave.depth': [0, 100],
    'commentsRating.caving': [2, 8],
    'massifs.id': 42,
    dataQuality: [0, 80],
    isTouristic: null,
    dangerPollution: 'false',
    'cave.length': [1, 'invalid']
  };
  expect(
    restoreSearch(
      `?gcSearch=${encodeURIComponent(serializeSearch({ ...params, filter }))}`,
      'entrances',
      {},
      20
    ).filter
  ).toEqual({
    'cave.isDiving': false,
    'cave.depth': [0, 100],
    'commentsRating.caving': [2, 8],
    'massifs.id': 42,
    dataQuality: [0, 80],
    isTouristic: null
  });
});

it('validates ranges even when a contextual default is already a range', () => {
  const filter = { 'cave.depth': { unexpected: 'object' } };
  expect(
    restoreSearch(
      `?gcSearch=${encodeURIComponent(serializeSearch({ ...params, filter }))}`,
      'entrances',
      { 'cave.depth': [0, 100] },
      20
    ).filter
  ).toEqual({});
});

it.each([
  ['persons', { type: 'AUTHOR' }, { type: 'AUTHOR' }],
  ['persons', {}, {}],
  ['massifs', {}, {}]
])(
  'preserves the supported %s filters on a shared URL',
  (entity, filter, expected) => {
    const applied = { ...params, entity, filter };
    expect(
      restoreSearch(
        `?gcSearch=${encodeURIComponent(serializeSearch(applied))}`,
        entity,
        {},
        20
      )
    ).toEqual({ ...applied, filter: expected });
  }
);
