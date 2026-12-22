import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import PropTypes from 'prop-types';

import { apiGet, apiPut, apiDelete, apiPatch, apiPost } from '@/api/client';
import { documentKeys, pointKeys } from '@/api/queryKeys';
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
  useAssociatePointWithCave,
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

it('moves and removes only the position on the requested file', async () => {
  const { result } = renderHook(() => useFilePosition(), { wrapper: Wrapper });
  const target = { pointId: 7, fileId: 42 };
  await act(async () =>
    result.current.mutateAsync({ ...target, position: { u: 0, v: 1 } })
  );
  expect(apiPut).toHaveBeenCalledWith(`${pointUrl(7)}/file-positions/42`, {
    u: 0,
    v: 1,
    pageNumber: 1
  });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.drawing(42) });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.detail(7) });
  await act(async () => result.current.mutateAsync(target));
  expect(apiDelete).toHaveBeenCalledWith(
    `${pointUrl(7)}/file-positions/42?pageNumber=1`
  );
});

it('rechecks the selected point and sends only the cave ID', async () => {
  apiGet.mockResolvedValue({
    id: 8,
    label: 'Station',
    underground: null,
    caveId: null
  });
  apiPatch.mockResolvedValue({ id: 8, caveId: 11 });
  const { result } = renderHook(() => useAssociatePointWithCave(), {
    wrapper: Wrapper
  });
  await act(async () => {
    await result.current.mutateAsync({ pointId: 8, caveId: 11 });
  });
  expect(apiGet).toHaveBeenCalledWith(pointUrl(8));
  expect(apiPatch).toHaveBeenCalledWith(pointUrl(8), { caveId: 11 });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: pointKeys.all });
});

it.each([
  { id: 8, caveId: 11 },
  { id: 8, caveId: 99 },
  { id: 8, caveId: null, isDeleted: true },
  { id: 8 },
  { id: 9, caveId: null }
])('does not reassign an unavailable point %j', async point => {
  apiGet.mockResolvedValue(point);
  const { result } = renderHook(() => useAssociatePointWithCave(), {
    wrapper: Wrapper
  });
  await act(async () => {
    await expect(
      result.current.mutateAsync({ pointId: 8, caveId: 11 })
    ).rejects.toMatchObject({ code: 'points.linkUnavailable' });
  });
  expect(apiPatch).not.toHaveBeenCalled();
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
      caveId: 7
    });
  });
  expect(apiPatch).toHaveBeenCalledWith(pointUrl(5), {
    label: 'New name',
    underground: true,
    caveId: 7
  });
  expect(invalidateAll).toHaveBeenCalledWith('points', { discardData: true });
});
