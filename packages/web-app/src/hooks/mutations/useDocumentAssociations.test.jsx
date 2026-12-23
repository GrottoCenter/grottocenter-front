import { act, renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import PropTypes from 'prop-types';

import { apiDelete, apiPut } from '@/api/client';
import {
  caveKeys,
  documentKeys,
  entranceKeys,
  massifKeys
} from '@/api/queryKeys';
import {
  associateDocumentToCaveUrl,
  associateDocumentToEntranceUrl,
  associateDocumentToMassifUrl
} from '@/conf/apiRoutes';
import { createTestQueryClient } from '@/test/renderWithProviders';
import {
  useLinkDocumentsToCave,
  useUnlinkDocumentToCave
} from './useLinkDocumentToCave';
import {
  useLinkDocumentToEntrance,
  useLinkDocumentToEntrances,
  useLinkDocumentsToEntrance,
  useUnlinkDocumentToEntrance
} from './useLinkDocumentToEntrance';
import {
  useLinkDocumentsToMassif,
  useUnlinkDocumentToMassif
} from './useLinkDocumentToMassif';

vi.mock('@/api/client', () => ({
  apiDelete: vi.fn(),
  apiPut: vi.fn()
}));

const makeWrapper = queryClient => {
  const Wrapper = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.propTypes = { children: PropTypes.node.isRequired };
  return Wrapper;
};

describe('document association mutations', () => {
  let queryClient;
  let invalidateQueries;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    invalidateQueries = vi
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue();
  });

  afterEach(() => {
    queryClient.clear();
    vi.clearAllMocks();
  });

  it('refreshes an entrance and its document after linking', async () => {
    apiPut.mockResolvedValue(null);
    const { result } = renderHook(() => useLinkDocumentToEntrance(), {
      wrapper: makeWrapper(queryClient)
    });

    await act(async () => {
      await result.current.mutateAsync({
        entranceId: 160325,
        document: { id: 234218 }
      });
    });

    expect(apiPut).toHaveBeenCalledWith(
      associateDocumentToEntranceUrl(160325, 234218)
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: entranceKeys.detail('160325')
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: documentKeys.detail('234218')
    });
  });

  it('links one document to multiple entrances and refreshes both sides', async () => {
    apiPut.mockResolvedValue(null);
    const { result } = renderHook(() => useLinkDocumentToEntrances(), {
      wrapper: makeWrapper(queryClient)
    });

    await act(async () => {
      await result.current.mutateAsync({
        documentId: 234218,
        entrances: [{ id: 42 }, { id: 43 }]
      });
    });

    expect(apiPut).toHaveBeenCalledTimes(2);
    expect(apiPut).toHaveBeenCalledWith(
      associateDocumentToEntranceUrl(42, 234218)
    );
    expect(apiPut).toHaveBeenCalledWith(
      associateDocumentToEntranceUrl(43, 234218)
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: documentKeys.detail(234218)
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: entranceKeys.detail(42)
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: entranceKeys.detail(43)
    });
  });

  it('waits for all entrance links and refreshes after a partial failure', async () => {
    const failure = new Error('second entrance failed');
    apiPut
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(null);
    const { result } = renderHook(() => useLinkDocumentToEntrances(), {
      wrapper: makeWrapper(queryClient)
    });
    let caughtError;

    await act(async () => {
      try {
        await result.current.mutateAsync({
          documentId: 7,
          entrances: [{ id: 1 }, { id: 2 }, { id: 3 }]
        });
      } catch (error) {
        caughtError = error;
      }
    });

    expect(caughtError).toBe(failure);
    expect(caughtError.rejections).toEqual([failure]);
    expect(apiPut).toHaveBeenCalledTimes(3);
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: documentKeys.detail(7)
    });
    [1, 2, 3].forEach(id =>
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: entranceKeys.detail(id)
      })
    );
  });

  it('waits for every entrance link and refreshes the final state on partial failure', async () => {
    const failure = new Error('second document failed');
    apiPut
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(null);
    const { result } = renderHook(() => useLinkDocumentsToEntrance(), {
      wrapper: makeWrapper(queryClient)
    });
    const documents = [{ id: 1 }, { id: 2 }, { id: 3 }];
    let caughtError;

    await act(async () => {
      try {
        await result.current.mutateAsync({ entranceId: 42, documents });
      } catch (error) {
        caughtError = error;
      }
    });

    expect(caughtError).toBe(failure);
    expect(caughtError.rejections).toEqual([failure]);
    expect(apiPut).toHaveBeenCalledTimes(3);
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: entranceKeys.detail(42)
    });
    documents.forEach(document => {
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: documentKeys.detail(document.id)
      });
    });
  });

  it('exposes every rejection reason when several links fail', async () => {
    const first = new Error('first failed');
    const second = new Error('second failed');
    apiPut
      .mockRejectedValueOnce(first)
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(second);
    const { result } = renderHook(() => useLinkDocumentsToEntrance(), {
      wrapper: makeWrapper(queryClient)
    });
    let caughtError;

    await act(async () => {
      try {
        await result.current.mutateAsync({
          entranceId: 42,
          documents: [{ id: 1 }, { id: 2 }, { id: 3 }]
        });
      } catch (error) {
        caughtError = error;
      }
    });

    expect(caughtError).toBe(first);
    expect(caughtError.rejections).toEqual([first, second]);
  });

  it('refreshes both sides after unlinking an entrance document', async () => {
    apiDelete.mockResolvedValue(null);
    const { result } = renderHook(() => useUnlinkDocumentToEntrance(), {
      wrapper: makeWrapper(queryClient)
    });

    await act(async () => {
      await result.current.mutateAsync({ entranceId: 42, documentId: 7 });
    });

    expect(apiDelete).toHaveBeenCalledWith(
      associateDocumentToEntranceUrl(42, 7)
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: entranceKeys.detail(42)
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: documentKeys.detail(7)
    });
  });

  it('refreshes the network, documents and entrances after a partial link failure', async () => {
    queryClient.setQueryData(caveKeys.detail('66'), {
      entrances: [1, { id: 2 }]
    });
    const { result } = renderHook(() => useLinkDocumentsToCave(), {
      wrapper: makeWrapper(queryClient)
    });
    const failure = new Error('second document failed');
    apiPut.mockResolvedValueOnce(null).mockRejectedValueOnce(failure);
    await act(async () => {
      await expect(
        result.current.mutateAsync({
          caveId: 66,
          documents: [{ id: 9 }, { id: 10 }]
        })
      ).rejects.toBe(failure);
    });
    expect(apiPut).toHaveBeenCalledWith(associateDocumentToCaveUrl(66, 9));
    expect(apiPut).toHaveBeenCalledWith(associateDocumentToCaveUrl(66, 10));
    [
      caveKeys.detail(66),
      documentKeys.detail(9),
      documentKeys.detail(10),
      entranceKeys.detail(1),
      entranceKeys.detail(2)
    ].forEach(queryKey => {
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey });
    });
    expect(invalidateQueries).toHaveBeenCalledTimes(5);
  });

  it('refreshes the network, document and entrances after unlinking', async () => {
    queryClient.setQueryData(caveKeys.detail(66), {
      entrances: [1, { id: 2 }]
    });
    const { result } = renderHook(() => useUnlinkDocumentToCave(), {
      wrapper: makeWrapper(queryClient)
    });
    apiDelete.mockResolvedValue(null);
    await act(async () => {
      await result.current.mutateAsync({ caveId: 66, documentId: 9 });
    });
    expect(apiDelete).toHaveBeenCalledWith(associateDocumentToCaveUrl(66, 9));
    [
      caveKeys.detail(66),
      documentKeys.detail(9),
      entranceKeys.detail(1),
      entranceKeys.detail(2)
    ].forEach(queryKey => {
      expect(invalidateQueries).toHaveBeenCalledWith({ queryKey });
    });
    expect(invalidateQueries).toHaveBeenCalledTimes(4);
  });

  it('refreshes only cached entrances of the linked cave when its detail is absent', async () => {
    invalidateQueries.mockRestore();
    queryClient.setQueryData(entranceKeys.detail(1), {
      cave: { id: 66 }
    });
    queryClient.setQueryData(entranceKeys.detail(2), {
      id: 2,
      cave: { id: 77 }
    });
    // Even entrance-shaped payloads under other keys must not select a detail.
    queryClient.setQueryData(entranceKeys.featuredImage(2), {
      id: 2,
      cave: { id: 66 }
    });
    queryClient.setQueryData(entranceKeys.list({ page: 1 }), {
      id: 2,
      cave: { id: 66 }
    });
    const { result } = renderHook(() => useLinkDocumentsToCave(), {
      wrapper: makeWrapper(queryClient)
    });
    apiPut.mockResolvedValue(null);
    await act(async () => {
      await result.current.mutateAsync({
        caveId: '66',
        documents: [{ id: 9 }]
      });
    });
    expect(
      queryClient.getQueryState(entranceKeys.detail(1)).isInvalidated
    ).toBe(true);
    expect(
      queryClient.getQueryState(entranceKeys.detail(2)).isInvalidated
    ).toBe(false);
  });

  it('refreshes the previous entrance target when unlinking without a cached cave', async () => {
    invalidateQueries.mockRestore();
    queryClient.setQueryData(documentKeys.detail(9), {
      cave: { id: 66 },
      attachedTo: { type: 'entrance', id: 1 }
    });
    queryClient.setQueryData(entranceKeys.detail(1), {
      id: 1,
      caveDocuments: [{ id: 9 }]
    });
    queryClient.setQueryData(entranceKeys.detail(66), { id: 66 });
    const { result } = renderHook(() => useUnlinkDocumentToCave(), {
      wrapper: makeWrapper(queryClient)
    });
    apiDelete.mockResolvedValue(null);
    await act(async () => {
      await result.current.mutateAsync({ caveId: 66, documentId: '9' });
    });
    expect(
      queryClient.getQueryState(entranceKeys.detail(1)).isInvalidated
    ).toBe(true);
    expect(
      queryClient.getQueryState(entranceKeys.detail(66)).isInvalidated
    ).toBe(false);
  });

  it('links several massif documents and invalidates once after the batch', async () => {
    apiPut.mockResolvedValue(null);
    const { result } = renderHook(() => useLinkDocumentsToMassif(), {
      wrapper: makeWrapper(queryClient)
    });
    const documents = [{ id: 10 }, { id: 11 }, { id: 12 }];

    await act(async () => {
      await result.current.mutateAsync({ massifId: '3663', documents });
    });

    documents.forEach(document => {
      expect(apiPut).toHaveBeenCalledWith(
        associateDocumentToMassifUrl('3663', document.id)
      );
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: documentKeys.detail(document.id)
      });
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: massifKeys.detail(3663)
    });
  });

  it('refreshes both sides after unlinking a massif document', async () => {
    apiDelete.mockResolvedValue(null);
    const { result } = renderHook(() => useUnlinkDocumentToMassif(), {
      wrapper: makeWrapper(queryClient)
    });

    await act(async () => {
      await result.current.mutateAsync({ massifId: '3663', documentId: 7 });
    });

    expect(apiDelete).toHaveBeenCalledWith(
      associateDocumentToMassifUrl('3663', 7)
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: massifKeys.detail(3663)
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: documentKeys.detail(7)
    });
  });
});
