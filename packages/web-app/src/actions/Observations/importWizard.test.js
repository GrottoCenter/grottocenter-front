import { apiGet, apiPostForm } from '@/api/client';
import { pointKeys } from '@/api/queryKeys';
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

const file = new File(['data'], 'sample.csv');

beforeEach(() => {
  queryClient.clear();
  vi.resetAllMocks();
});

it.each([
  { pointId: 9 },
  { pointId: 9, entranceId: 101 },
  { pointId: 9, networkId: 42 },
  { entranceId: 101 },
  { networkId: 42 },
  {
    newPoint: {
      label: 'Station',
      underground: true,
      networkId: 42,
      description: '**Station**'
    }
  },
  {
    newPoint: {
      label: 'Weather',
      underground: false,
      latitude: 0,
      longitude: 0
    }
  }
])('sends the profile without a label lookup: %o', async profile => {
  const dispatch = vi.fn();
  const pointId = profile.newPoint ? 10 : (profile.pointId ?? null);
  apiPostForm.mockResolvedValue({ documentId: 1, pointId });
  await submitObservationsImport(file, profile)(dispatch);
  expect(apiGet).not.toHaveBeenCalled();
  expect(apiPostForm).toHaveBeenCalledOnce();
  const form = apiPostForm.mock.calls[0][1];
  expect(form.get('file').name).toBe(file.name);
  expect(JSON.parse(form.get('profile'))).toEqual(profile);
  expect(dispatch).toHaveBeenLastCalledWith(
    expect.objectContaining({ documentId: 1, pointId })
  );
});

it('refreshes the existing point and its document counts after an import', async () => {
  const detail = pointKeys.detail(9);
  const list = pointKeys.list({ networkId: 42, underground: true, page: 2 });
  const drawing = pointKeys.drawing(88);
  const otherPoint = pointKeys.detail(10);
  queryClient.setQueryData(detail, { id: 9, documents: [] });
  queryClient.setQueryData(list, { points: [{ id: 9, documentCount: 0 }] });
  queryClient.setQueryData(drawing, {
    points: [{ pointId: 9, documentCount: 0 }]
  });
  queryClient.setQueryData(otherPoint, { id: 10 });
  apiPostForm.mockResolvedValue({ documentId: 1, pointId: 9 });

  await submitObservationsImport(file, { pointId: 9, networkId: 42 })(vi.fn());

  for (const key of [detail, list, drawing])
    expect(queryClient.getQueryState(key).isInvalidated).toBe(true);
  expect(queryClient.getQueryState(otherPoint).isInvalidated).toBe(false);
});

it.each(['IMPORT_VALIDATION_ERROR', 'IMPORT_REFERENCE_ERROR'])(
  'reports %s without retrying as creation',
  async code => {
    const details = [{ message: 'Incompatible association' }];
    apiPostForm.mockRejectedValue({
      status: 400,
      body: { code, metadata: { details } }
    });
    const dispatch = vi.fn();
    await submitObservationsImport(file, { pointId: 9 })(dispatch);
    expect(apiPostForm).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenLastCalledWith({
      type: SUBMIT_OBSERVATIONS_IMPORT_FAILURE,
      error: expect.objectContaining({ code, details, status: 400 })
    });
  }
);
