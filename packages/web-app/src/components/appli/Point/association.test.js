import {
  caveTarget,
  entranceTarget,
  sameTarget,
  targetParams
} from './association';

const entrance = { id: 101, name: 'East' };
const cave = { id: 101, name: 'Network', entrances: [entrance] };
it('switches to the network when a second entrance becomes visible', () => {
  const single = caveTarget(cave);
  const member = entranceTarget({
    ...entrance,
    cave: { ...cave, entrances: [entrance, { id: 102 }] }
  });
  expect(sameTarget(single, member)).toBe(false);
  expect(targetParams(single)).toEqual({ entranceId: 101 });
  expect(targetParams(member)).toEqual({ networkId: 101 });
});
it('excludes redirected and deleted targets', () => {
  expect(caveTarget({ ...cave, isDeleted: true })).toBeNull();
  expect(
    caveTarget({
      ...cave,
      entrances: [
        { id: 1, isDeleted: true },
        { id: 2, redirectTo: 3 }
      ]
    })
  ).toBeNull();
  expect(entranceTarget({ ...entrance, cave, redirectTo: 2 })).toBeNull();
});
