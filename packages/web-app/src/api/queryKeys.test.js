import {
  advancedSearchKeys,
  caveKeys,
  countryKeys,
  documentKeys,
  entranceKeys,
  massifKeys,
  massifPreviewKeys,
  organizationKeys,
  personKeys
} from './queryKeys';

describe('entity detail query keys', () => {
  it.each([
    ['document', documentKeys],
    ['massif', massifKeys],
    ['cave', caveKeys],
    ['entrance', entranceKeys],
    ['person', personKeys],
    ['organization', organizationKeys],
    ['country', countryKeys]
  ])('normalizes numeric and string %s ids to the same key', (_name, keys) => {
    expect(keys.detail(42)).toEqual(keys.detail('42'));
  });

  it('keeps document detail options after the normalized id', () => {
    expect(documentKeys.detail(42, true)).toEqual([
      'document',
      'detail',
      '42',
      true
    ]);
  });

  it('normalizes massif preview ids', () => {
    expect(massifPreviewKeys.sensitive(42)).toEqual(
      massifPreviewKeys.sensitive('42')
    );
  });
});

describe('advanced search query keys', () => {
  it('uses the same cache key for an omitted page and an explicit page 1', () => {
    expect(advancedSearchKeys.results({})).toEqual([
      'advancedSearch',
      'results',
      { page: 1 }
    ]);
    expect(advancedSearchKeys.results({ page: 1 })).toEqual(
      advancedSearchKeys.results({})
    );
  });

  it('preserves the requested page and search parameters', () => {
    const params = { entity: 'documents', size: 20, page: 2 };
    expect(advancedSearchKeys.results(params)).toEqual([
      'advancedSearch',
      'results',
      params
    ]);
  });
});
