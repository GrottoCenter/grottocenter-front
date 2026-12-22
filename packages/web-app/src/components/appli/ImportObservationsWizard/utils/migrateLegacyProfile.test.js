import { apiGet } from '@/api/client';
import { migrateLegacyProfile } from './migrateLegacyProfile';

vi.mock('@/api/client', () => ({ apiGet: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

it.each([
  [{ pointId: 9, caveId: 42 }, { pointId: 9 }],
  [
    { pointId: 9, networkId: 42 },
    { pointId: 9, networkId: 42 }
  ],
  [
    { newPoint: { caveId: null, label: 'Station' } },
    { newPoint: { label: 'Station' } }
  ]
])('skips cave resolution for %o', async (profile, expected) => {
  expect(await migrateLegacyProfile(profile)).toEqual(expected);
  expect(apiGet).not.toHaveBeenCalled();
});

it('uses the single entrance ID from the cave, never its internal ID', async () => {
  apiGet.mockResolvedValue({ id: 42, entrances: [{ id: 101 }] });
  expect(await migrateLegacyProfile({ caveId: 42 })).toEqual({
    entranceId: 101
  });
});

it('migrates a new point within a network without adding a root constraint', async () => {
  apiGet.mockResolvedValue({ id: 42, entrances: [{ id: 101 }, { id: 102 }] });
  expect(
    await migrateLegacyProfile({ newPoint: { label: 'Station', caveId: 42 } })
  ).toEqual({ newPoint: { label: 'Station', networkId: 42 } });
});

it('refuses to guess an unavailable target', async () => {
  apiGet.mockResolvedValue({ id: 42, entrances: [] });
  await expect(migrateLegacyProfile({ caveId: 42 })).rejects.toThrow();
});
