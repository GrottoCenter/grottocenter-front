import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import PropTypes from 'prop-types';

import { apiPost } from '@/api/client';
import { caveKeys, entranceKeys, massifKeys } from '@/api/queryKeys';
import { postDescriptionUrl } from '@/conf/apiRoutes';
import { createTestQueryClient } from '@/test/renderWithProviders';
import { useCreateDescription } from './useDescription';

vi.mock('@/api/client', () => ({
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiDelete: vi.fn()
}));

let queryClient;
const Wrapper = ({ children }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
Wrapper.propTypes = { children: PropTypes.node.isRequired };

beforeEach(() => {
  vi.resetAllMocks();
  queryClient = createTestQueryClient();
});

afterEach(() => queryClient.clear());

it('creates an entrance description and refreshes contribution owners', async () => {
  apiPost.mockResolvedValue({ id: 9 });
  const invalidate = vi
    .spyOn(queryClient, 'invalidateQueries')
    .mockResolvedValue();
  const { result } = renderHook(() => useCreateDescription(), {
    wrapper: Wrapper
  });

  await act(async () => {
    await result.current.mutateAsync({
      entrance: 5,
      title: 'Access',
      body: 'Near the spring',
      language: 'eng'
    });
  });

  expect(apiPost).toHaveBeenCalledWith(postDescriptionUrl, {
    entrance: 5,
    cave: undefined,
    massif: undefined,
    title: 'Access',
    body: 'Near the spring',
    language: 'eng'
  });
  expect(invalidate.mock.calls).toEqual([
    [{ queryKey: entranceKeys.all }],
    [{ queryKey: caveKeys.all }],
    [{ queryKey: massifKeys.all }]
  ]);
});
