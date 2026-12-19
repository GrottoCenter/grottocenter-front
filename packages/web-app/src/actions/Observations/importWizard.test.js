import { apiGet, apiPostForm } from '@/api/client';
import queryClient from '@/conf/queryClient';
import {
  submitObservationsImport,
  SUBMIT_OBSERVATIONS_IMPORT_FAILURE
} from './importWizard';

vi.mock('@/api/client', () => ({ apiGet: vi.fn(), apiPostForm: vi.fn() }));
vi.mock('@/conf/queryClient', async () => {
  const { QueryClient } = await import('@tanstack/react-query');
  return { default: new QueryClient() };
});
vi.mock('../Login', () => ({ postLogout: vi.fn() }));

const profile = { pointId: 9, pointLabel: 'Station', caveId: 42 };
const point = { id: 9, label: 'Station', caveId: 42 };
const file = new File(['data'], 'sample.csv');

beforeEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
  apiPostForm.mockResolvedValue({ documentId: 1 });
});

it('rechecks the exact label within the cave and sends only API fields', async () => {
  apiGet.mockResolvedValue({
    points: [point, { ...point, id: 3, label: 'Station B' }],
    total: 2
  });
  await submitObservationsImport(file, profile)(vi.fn());
  const params = new URL(apiGet.mock.calls[0][0], 'https://example.org')
    .searchParams;
  expect(params.get('caveId')).toBe('42');
  expect(params.get('query')).toBe('Station');
  expect(JSON.parse(apiPostForm.mock.calls[0][1].get('profile'))).toEqual({
    pointLabel: 'Station',
    caveId: 42
  });
});

it('checks all pages for detached points and ignores points in caves', async () => {
  apiGet
    .mockResolvedValueOnce({ points: [point], total: 101 })
    .mockResolvedValueOnce({
      points: [{ ...point, caveId: null }],
      total: 101
    });
  await submitObservationsImport(file, { ...profile, caveId: null })(vi.fn());
  expect(apiGet).toHaveBeenCalledTimes(2);
  expect(apiGet.mock.calls[1][0]).toContain('page=2');
  expect(apiGet.mock.calls[1][0]).not.toContain('caveId');
  expect(apiPostForm).toHaveBeenCalledOnce();
});

it.each([
  ['renamed', [{ ...point, label: 'Station 2' }]],
  ['deleted', []],
  ['replaced', [{ ...point, id: 10 }]],
  ['moved', [{ ...point, caveId: null }]],
  ['ambiguous', [point, { ...point, id: 10 }]]
])('blocks submission if the point is %s', async (_, points) => {
  apiGet.mockResolvedValue({ points, total: points.length });
  const dispatch = vi.fn();
  await submitObservationsImport(file, profile)(dispatch);
  expect(apiPostForm).not.toHaveBeenCalled();
  expect(dispatch).toHaveBeenCalledWith({
    type: SUBMIT_OBSERVATIONS_IMPORT_FAILURE,
    error: { code: 'ImportObservationsWizard.pointMismatch' }
  });
});

it('keeps manual imports independent of point search', async () => {
  await submitObservationsImport(file, { pointLabel: 'New' })(vi.fn());
  expect(apiGet).not.toHaveBeenCalled();
  expect(apiPostForm).toHaveBeenCalledOnce();
});
