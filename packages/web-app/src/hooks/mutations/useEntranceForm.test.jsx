import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut } from '@/api/client';
import { entranceKeys } from '@/api/queryKeys';
import { createTestQueryClient } from '@/test/renderWithProviders';
import { useEntrance } from '../queries/useEntrance';
import { useCreateEntrance, useUpdateEntrance } from './useEntranceForm';
import {
  useCreateCaveAndEntrance,
  useUpdateCaveAndEntrance
} from './useCaveForm';

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn()
}));
vi.mock('@/utils/mapTileCache', () => ({
  invalidateAll: vi.fn(),
  invalidateTileAt: vi.fn()
}));

afterEach(() => vi.resetAllMocks());

it.each([false, true])(
  'notifies conversion only after the entrance is created (combined: %s)',
  async combined => {
    const queryClient = createTestQueryClient();
    const onSuccess = vi.fn();
    const entrance = { id: 42, latitude: 45, longitude: 6 };
    apiPost.mockImplementation(url =>
      Promise.resolve(url.endsWith('/caves') ? { id: 7 } : entrance)
    );
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result, unmount } = renderHook(
      () =>
        combined
          ? useCreateCaveAndEntrance({ onSuccess })
          : useCreateEntrance({ onSuccess }),
      { wrapper }
    );
    await act(async () => {
      await result.current.mutateAsync(
        combined
          ? { caveData: {}, entranceData: { latitude: 45, longitude: 6 } }
          : { latitude: 45, longitude: 6 }
      );
    });
    expect(onSuccess).toHaveBeenCalledExactlyOnceWith(entrance);
    expect(apiPost).toHaveBeenCalledTimes(combined ? 2 : 1);
    unmount();
    queryClient.clear();
  }
);

it('does not notify conversion if the cave succeeds but the entrance fails', async () => {
  const queryClient = createTestQueryClient();
  const onSuccess = vi.fn();
  apiPost
    .mockResolvedValueOnce({ id: 7 })
    .mockRejectedValueOnce(new Error('Failed'));
  const wrapper = ({ children }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result, unmount } = renderHook(
    () => useCreateCaveAndEntrance({ onSuccess }),
    { wrapper }
  );
  await act(async () => {
    await expect(
      result.current.mutateAsync({ caveData: {}, entranceData: {} })
    ).rejects.toThrow('Failed');
  });
  expect(onSuccess).not.toHaveBeenCalled();
  unmount();
  queryClient.clear();
});

it.each([false, true])(
  'refreshes combined updates but reuses entrance-only responses (combined: %s)',
  async combined => {
    const queryClient = createTestQueryClient();
    const original = {
      id: 1,
      documents: [],
      featuredFile: null,
      cave: { id: 2, depth: 10 }
    };
    const updated = {
      ...original,
      featuredFile: { id: 10, fileName: 'cave.jpg', completePath: '/cave.jpg' }
    };
    const refreshed = { ...updated, cave: { id: 2, depth: 20 } };
    apiGet.mockResolvedValueOnce(original).mockResolvedValue(refreshed);
    apiPut.mockImplementation(url =>
      Promise.resolve(url.includes('/entrances/') ? updated : { id: 2 })
    );
    const wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result, unmount } = renderHook(
      () => ({
        entrance: useEntrance(1),
        updateEntrance: useUpdateEntrance(),
        updateBoth: useUpdateCaveAndEntrance()
      }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.entrance.isSuccess).toBe(true));
    await act(async () => {
      if (combined)
        await result.current.updateBoth.mutateAsync({
          caveData: { id: 2, depth: 20 },
          entranceData: { id: 1, featuredFile: 10 }
        });
      else
        await result.current.updateEntrance.mutateAsync({
          id: 1,
          featuredFile: 10
        });
    });
    await waitFor(() =>
      expect(result.current.entrance.data).toEqual(
        combined ? refreshed : updated
      )
    );
    expect(queryClient.getQueryData(entranceKeys.detail('1'))).toEqual(
      combined ? refreshed : updated
    );
    expect(apiGet).toHaveBeenCalledTimes(combined ? 2 : 1);
    unmount();
    queryClient.clear();
  }
);
