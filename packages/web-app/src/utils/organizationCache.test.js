import { createTestQueryClient } from '@/test/renderWithProviders';
import { advancedSearchKeys, organizationKeys } from '@/api/queryKeys';
import {
  invalidateOrganizationCaches,
  subscribeOrganizationMapChanges
} from './organizationCache';
import { invalidateAll } from './mapTileCache';

vi.mock('./mapTileCache', async importOriginal => ({
  ...(await importOriginal()),
  invalidateAll: vi.fn()
}));

it('invalidates embedded references and refreshes map subscribers, without clearing unrelated session data', () => {
  const client = createTestQueryClient();
  const orgKey = ['organization', 'detail', '42'];
  const documentKey = ['document', 'detail', '7'];
  const searchKey = advancedSearchKeys.results({ entity: 'organizations' });
  const quickKey = [
    'quicksearch',
    'results',
    { entities: ['documents', 'entrances'] }
  ];
  const accountKey = ['account', 'current'];
  const invalidatedKeys = [
    orgKey,
    documentKey,
    searchKey,
    quickKey,
    organizationKeys.duplicates
  ];
  [...invalidatedKeys, accountKey].forEach(key => client.setQueryData(key, {}));
  const listener = vi.fn();
  const unsubscribe = subscribeOrganizationMapChanges(listener);
  invalidateOrganizationCaches(client);
  invalidatedKeys.forEach(key =>
    expect(client.getQueryState(key).isInvalidated).toBe(true)
  );
  expect(client.getQueryState(accountKey).isInvalidated).toBe(false);
  expect(invalidateAll).toHaveBeenCalledWith('organizations', {
    discardData: true
  });
  expect(listener).toHaveBeenCalledTimes(1);
  unsubscribe();
  invalidateOrganizationCaches(client);
  expect(listener).toHaveBeenCalledTimes(1);
});
