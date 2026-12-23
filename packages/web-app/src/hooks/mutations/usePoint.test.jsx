import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import PropTypes from 'prop-types';

import { apiGet, apiPut, apiDelete, apiPatch, apiPost } from '@/api/client';
import {
  caveKeys,
  entranceKeys,
  massifKeys,
  documentKeys,
  pointKeys
} from '@/api/queryKeys';
import {
  deletePointUrl,
  pointDocumentUrl,
  pointUrl,
  restorePointUrl
} from '@/conf/apiRoutes';
import { createTestQueryClient } from '@/test/renderWithProviders';
import { invalidateAll } from '@/utils/mapTileCache';
import {
  useFilePosition,
  useAssociatePoint,
  useLinkDocumentsToPoint,
  useUnlinkDocumentFromPoint,
  useDeletePoint,
  useRestorePoint,
  useUpdatePoint
} from './usePoint';

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiPut: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn()
}));
vi.mock('@/utils/mapTileCache', () => ({ invalidateAll: vi.fn() }));

let queryClient;
let invalidate;
const Wrapper = ({ children }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
Wrapper.propTypes = { children: PropTypes.node.isRequired };

beforeEach(() => {
  vi.resetAllMocks();
  queryClient = createTestQueryClient();
  invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
});
afterEach(() => queryClient.clear());

it.each(['place', 'move', 'remove'])(
  'updates the requested position and refreshes the drawing, point and counts on %s',
  async operation => {
    const { result } = renderHook(() => useFilePosition(), {
      wrapper: Wrapper
    });
    const position = operation === 'remove' ? undefined : { u: 0, v: 1 };
    await act(async () =>
      result.current.mutateAsync({
        operation,
        pointId: 7,
        fileId: 42,
        position
      })
    );
    const url = `${pointUrl(7)}/file-positions/42`;
    if (operation === 'remove') {
      expect(apiDelete).toHaveBeenCalledWith(`${url}?pageNumber=1`);
      expect(apiPut).not.toHaveBeenCalled();
    } else {
      expect(apiPut).toHaveBeenCalledExactlyOnceWith(url, {
        ...position,
        pageNumber: 1
      });
      expect(apiDelete).not.toHaveBeenCalled();
    }
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: pointKeys.drawing(42)
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.detail(7) });
    for (const keys of [documentKeys, entranceKeys, caveKeys, massifKeys])
      expect(invalidate).toHaveBeenCalledWith({ queryKey: keys.all });
  }
);

it('does not interpret missing move coordinates as removal', async () => {
  const { result } = renderHook(() => useFilePosition(), { wrapper: Wrapper });
  await act(async () =>
    expect(
      result.current.mutateAsync({ operation: 'move', pointId: 7, fileId: 42 })
    ).rejects.toThrow()
  );
  expect(apiDelete).not.toHaveBeenCalled();
});

it.each(['networkId', 'entranceId'])(
  'attaches conditionally with %s',
  async key => {
    const { result } = renderHook(() => useAssociatePoint(), {
      wrapper: Wrapper
    });
    await act(async () =>
      result.current.mutateAsync({ pointId: 8, [key]: 11 })
    );
    expect(apiGet).not.toHaveBeenCalled();
    expect(apiPatch).toHaveBeenCalledWith(pointUrl(8), {
      [key]: 11,
      onlyIfDetached: true
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.all });
  }
);

it('refreshes target choices and drawing scopes after an eligibility change', async () => {
  apiPatch.mockRejectedValueOnce(
    Object.assign(new Error('Invalid association'), { status: 400 })
  );
  const { result } = renderHook(() => useUpdatePoint(), { wrapper: Wrapper });
  await act(async () =>
    expect(
      result.current.mutateAsync({ id: 8, entranceId: 11 })
    ).rejects.toMatchObject({ status: 400 })
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.drawings });
  expect(apiPatch).toHaveBeenCalledExactlyOnceWith(pointUrl(8), {
    entranceId: 11
  });
});

it('refreshes available points on a concurrent attachment without retrying', async () => {
  apiPatch.mockRejectedValueOnce(
    Object.assign(new Error('Conflict'), { status: 409 })
  );
  const { result } = renderHook(() => useAssociatePoint(), {
    wrapper: Wrapper
  });
  await act(async () =>
    expect(
      result.current.mutateAsync({ pointId: 8, entranceId: 11 })
    ).rejects.toMatchObject({ code: 'points.linkUnavailable' })
  );
  expect(apiPatch).toHaveBeenCalledTimes(1);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.all });
});

it('waits for all document links before refreshing, including after a conflict', async () => {
  const conflict = Object.assign(new Error('Already attached'), {
    status: 409
  });
  let finishSecond;
  apiPut.mockRejectedValueOnce(conflict).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishSecond = resolve;
      })
  );
  const { result } = renderHook(() => useLinkDocumentsToPoint(), {
    wrapper: Wrapper
  });
  let mutation;
  await act(async () => {
    mutation = result.current
      .mutateAsync({ pointId: 5, documents: [{ id: 1 }, { id: 2 }] })
      .catch(error => error);
    await Promise.resolve();
  });
  expect(invalidate).not.toHaveBeenCalled();
  await act(async () => {
    finishSecond(null);
    expect(await mutation).toBe(conflict);
  });
  expect(apiPut).toHaveBeenCalledWith(pointDocumentUrl(5, 1));
  expect(apiPut).toHaveBeenCalledWith(pointDocumentUrl(5, 2));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.detail(5) });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.lists });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.drawings });
  [1, 2].forEach(id =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: documentKeys.detail(id)
    })
  );
});

it('refreshes both sides after unlinking a document', async () => {
  apiDelete.mockResolvedValue(null);
  const { result } = renderHook(() => useUnlinkDocumentFromPoint(), {
    wrapper: Wrapper
  });
  await act(async () => {
    await result.current.mutateAsync({ pointId: 5, documentId: 2 });
  });
  expect(apiDelete).toHaveBeenCalledWith(pointDocumentUrl(5, 2));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.detail(5) });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.lists });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.drawings });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: documentKeys.detail(2) });
});

it('soft-deletes and refreshes Point lists and map tiles', async () => {
  apiDelete.mockResolvedValue({ id: 5, isDeleted: true });
  const { result } = renderHook(() => useDeletePoint(), { wrapper: Wrapper });
  await act(async () => {
    await result.current.mutateAsync({ id: 5 });
  });
  expect(apiDelete).toHaveBeenCalledWith(deletePointUrl(5));
  expect(invalidate).toHaveBeenCalledWith(
    expect.objectContaining({ queryKey: pointKeys.all })
  );
  expect(invalidateAll).toHaveBeenCalledWith('points', { discardData: true });
});

it('permanently deletes with the explicit API flag', async () => {
  apiDelete.mockResolvedValue({ id: 5, isDeleted: true });
  const { result } = renderHook(() => useDeletePoint(), { wrapper: Wrapper });
  await act(async () => {
    await result.current.mutateAsync({ id: 5, isPermanent: true });
  });
  expect(apiDelete).toHaveBeenCalledWith(`${pointUrl(5)}?isPermanent=1`);
});

it('preserves the permanent-delete dependency conflict for inline display', async () => {
  const conflict = Object.assign(new Error('Point has dependencies'), {
    status: 409,
    body: {
      code: 'E_POINT_HAS_DEPENDENCIES',
      metadata: { observations: [8], riggings: [9], histories: [10] }
    }
  });
  apiDelete.mockRejectedValue(conflict);
  const { result } = renderHook(() => useDeletePoint(), { wrapper: Wrapper });

  await act(async () => {
    await expect(
      result.current.mutateAsync({ id: 5, isPermanent: true })
    ).rejects.toBe(conflict);
  });

  await waitFor(() => expect(result.current.error).toBe(conflict));
  expect(invalidateAll).not.toHaveBeenCalled();
});

it('restores a Point and refreshes Point lists and map tiles', async () => {
  apiPost.mockResolvedValue({ id: 5, isDeleted: false });
  const { result } = renderHook(() => useRestorePoint(), { wrapper: Wrapper });
  await act(async () => {
    await result.current.mutateAsync({ id: 5 });
  });
  expect(apiPost).toHaveBeenCalledWith(restorePointUrl(5));
  expect(invalidate).toHaveBeenCalledWith(
    expect.objectContaining({ queryKey: pointKeys.all })
  );
  expect(invalidateAll).toHaveBeenCalledWith('points', { discardData: true });
});

it('uses a partial update and preserves omitted coordinates', async () => {
  apiPatch.mockResolvedValue({ id: 5 });
  const { result } = renderHook(() => useUpdatePoint(), { wrapper: Wrapper });
  await act(async () => {
    await result.current.mutateAsync({
      id: 5,
      label: 'New name',
      underground: true,
      networkId: 7
    });
  });
  expect(apiPatch).toHaveBeenCalledWith(pointUrl(5), {
    label: 'New name',
    underground: true,
    networkId: 7
  });
  expect(invalidateAll).toHaveBeenCalledWith('points', { discardData: true });
});
