import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  organizationKeys,
  documentKeys,
  entranceKeys,
  pointKeys
} from '@/api/queryKeys';
import {
  completeEntityDeletion,
  completeEntityRestoration
} from './entityDeletionCache';

describe('entity deletion cache lifecycle', () => {
  let client;
  const sourceKey = organizationKeys.detail(42);
  const source = { id: 42, name: 'Old club', isDeleted: false, redirectTo: 99 };

  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } }
    });
    client.setQueryData(sourceKey, source);
  });

  afterEach(() => client.clear());

  it.each([true, false])(
    'preserves the popup shape when applying an entrance mutation response (isDeleted: %s)',
    async isDeleted => {
      const detailKey = entranceKeys.detail(1);
      const imageKey = entranceKeys.featuredImage(1);
      const image = {
        id: 1,
        name: 'Entrance',
        featuredFile: { id: 10 },
        isDeleted: !isDeleted,
        redirectTo: null
      };
      const detail = { ...image, documents: [], descriptions: [] };
      const response = {
        ...detail,
        name: 'Updated entrance',
        featuredFile: null,
        documents: [{ id: 5 }],
        deletionReason: 'Updated deletion metadata',
        isDeleted,
        redirectTo: isDeleted ? 2 : null
      };
      client.setQueryData(detailKey, detail);
      client.setQueryData(imageKey, image);

      if (isDeleted) {
        await completeEntityDeletion(client, entranceKeys, response, {
          id: 1,
          entityId: 2,
          isPermanent: false
        });
      } else {
        await completeEntityRestoration(client, entranceKeys, response, {
          id: 1
        });
      }

      expect(client.getQueryData(detailKey)).toEqual(response);
      expect(client.getQueryData(imageKey)).toEqual({
        id: 1,
        name: response.name,
        featuredFile: null,
        isDeleted,
        redirectTo: response.redirectTo
      });
      expect(client.getQueryState(detailKey).isInvalidated).toBe(true);
      expect(client.getQueryState(imageKey).isInvalidated).toBe(true);
    }
  );

  it.each([true, false])(
    'merges new response fields into full document details and variants (isDeleted: %s)',
    async isDeleted => {
      const detailKey = documentKeys.detail(7);
      const variantKey = documentKeys.detail(7, { requireUpdate: true });
      const detail = { id: 7, name: 'Document', isDeleted: !isDeleted };
      const response = {
        ...detail,
        deletionReason: 'Updated deletion metadata',
        isDeleted,
        redirectTo: null
      };
      client.setQueryData(detailKey, detail);
      client.setQueryData(variantKey, detail);

      if (isDeleted) {
        await completeEntityDeletion(client, documentKeys, response, {
          id: 7,
          isPermanent: false
        });
      } else {
        await completeEntityRestoration(client, documentKeys, response, {
          id: 7
        });
      }

      expect(client.getQueryData(detailKey)).toEqual(response);
      expect(client.getQueryData(variantKey)).toEqual(response);
    }
  );

  it.each([true, false])(
    'preserves point document pages and complete positions (isDeleted: %s)',
    async isDeleted => {
      const detailKey = pointKeys.detail(7);
      const documentsKey = pointKeys.documents(7, { page: 2, size: 20 });
      const positionsKey = pointKeys.positions(7);
      const documents = Array.from({ length: 25 }, (_, id) => ({ id }));
      const positions = documents.map(({ id }) => ({ documentId: id }));
      const page = { documents: documents.slice(20), total: 25, page: 2 };
      const fullPositions = { positions, total: 25 };
      const response = {
        id: 7,
        isDeleted,
        documents,
        positions: positions.slice(0, 20)
      };
      client.setQueryData(detailKey, { id: 7, isDeleted: !isDeleted });
      client.setQueryData(documentsKey, page);
      client.setQueryData(positionsKey, fullPositions);
      const complete = isDeleted
        ? completeEntityDeletion
        : completeEntityRestoration;
      await complete(client, pointKeys, response, { id: 7 });
      expect(client.getQueryData(detailKey)).toMatchObject(response);
      expect(client.getQueryData(documentsKey)).toEqual(page);
      expect(client.getQueryData(positionsKey)).toEqual(fullPositions);
      [documentsKey, positionsKey].forEach(key =>
        expect(client.getQueryState(key).isInvalidated).toBe(true)
      );
    }
  );

  it.each([true, false])(
    'invalidates point detail and collection data after a document change (isDeleted: %s)',
    async isDeleted => {
      const keys = [
        pointKeys.detail(5),
        pointKeys.documents(5, { page: 1 }),
        pointKeys.positions(5)
      ];
      keys.forEach(key => client.setQueryData(key, {}));
      const complete = isDeleted
        ? completeEntityDeletion
        : completeEntityRestoration;
      await complete(client, documentKeys, { id: 42, isDeleted }, { id: 42 });
      keys.forEach(key =>
        expect(client.getQueryState(key).isInvalidated).toBe(true)
      );
    }
  );

  it('applies confirmed soft deletion and invalidates merge targets and related lists without refetching the source', async () => {
    const fetchSource = vi.fn();
    const observer = new QueryObserver(client, {
      queryKey: sourceKey,
      queryFn: fetchSource
    });
    const unsubscribe = observer.subscribe(() => {});
    const targetKey = organizationKeys.detail(43);
    const relatedKey = documentKeys.detail(7);
    client.setQueryData(targetKey, { id: 43 });
    client.setQueryData(relatedKey, { id: 7 });
    await completeEntityDeletion(
      client,
      organizationKeys,
      {},
      { id: 42, entityId: 43, isPermanent: false }
    );
    expect(client.getQueryData(sourceKey)).toEqual({
      ...source,
      isDeleted: true,
      redirectTo: 43
    });
    expect(fetchSource).not.toHaveBeenCalled();
    expect(client.getQueryState(targetKey).isInvalidated).toBe(true);
    expect(client.getQueryState(relatedKey).isInvalidated).toBe(true);
    unsubscribe();
  });

  it('retains the mounted hard-deleted source until unmount, then removes it and inactive variants', async () => {
    const fetchSource = vi.fn();
    const observer = new QueryObserver(client, {
      queryKey: sourceKey,
      queryFn: fetchSource
    });
    const unsubscribe = observer.subscribe(() => {});
    const variantKey = [...sourceKey, { preview: true }];
    client.setQueryData(variantKey, source);
    await completeEntityDeletion(client, organizationKeys, null, {
      id: 42,
      isPermanent: true
    });
    expect(client.getQueryData(sourceKey)).toEqual(source);
    expect(client.getQueryData(variantKey)).toBeUndefined();
    expect(fetchSource).not.toHaveBeenCalled();
    unsubscribe();
    expect(client.getQueryData(sourceKey)).toBeUndefined();
  });

  it('clears an old redirect when no replacement was selected and does not manufacture unloaded details', async () => {
    await completeEntityDeletion(client, organizationKeys, null, {
      id: 42,
      isPermanent: false
    });
    expect(client.getQueryData(sourceKey).redirectTo).toBeNull();
    await completeEntityDeletion(client, organizationKeys, null, {
      id: 99,
      isPermanent: false
    });
    expect(client.getQueryData(organizationKeys.detail(99))).toBeUndefined();
  });

  it('restores the cached source and clears its redirect even if the background refresh fails', async () => {
    client.setQueryData(sourceKey, { ...source, isDeleted: true });
    const fetchSource = vi
      .fn()
      .mockRejectedValue(new Error('Refresh unavailable'));
    const observer = new QueryObserver(client, {
      queryKey: sourceKey,
      queryFn: fetchSource
    });
    const unsubscribe = observer.subscribe(() => {});
    await completeEntityRestoration(client, organizationKeys, null, { id: 42 });
    expect(client.getQueryData(sourceKey)).toEqual({
      ...source,
      redirectTo: null
    });
    expect(fetchSource).toHaveBeenCalledOnce();
    unsubscribe();
  });
});
