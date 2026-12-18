import {
  applyPracticeStatus,
  filterPractice,
  getPracticeStatus,
  hasPracticeCoordinates,
  NONE,
  GOAL,
  VISITED
} from './entrancePractice';

const entrance = { id: 21, name: 'Étoile', latitude: 0, longitude: 6 };
const hidden = { id: 22, name: null, latitude: null, longitude: null };
const profile = { id: 4, goalEntrances: [hidden], exploredEntrances: [] };

it.each([
  [NONE, GOAL],
  [NONE, VISITED],
  [GOAL, NONE],
  [GOAL, VISITED],
  [VISITED, GOAL],
  [VISITED, NONE]
])('applies %s → %s exclusively and reversibly', (initial, target) => {
  const before = applyPracticeStatus(profile, entrance, initial);
  const after = applyPracticeStatus(before, entrance, target);
  expect(getPracticeStatus(after, '21')).toBe(target);
  expect(after.goalEntrances.map(item => item.id)).toEqual(
    target === GOAL ? [22, 21] : [22]
  );
  expect(after.exploredEntrances.map(item => item.id)).toEqual(
    target === VISITED ? [21] : []
  );
  expect(applyPracticeStatus(after, entrance, initial)).toEqual(before);
  expect(getPracticeStatus(before, 21)).toBe(initial);
  expect(getPracticeStatus(null, 21)).toBeNull();
});

it('keeps only server-authorized coordinates, including zero', () => {
  const moved = applyPracticeStatus(profile, { ...entrance, id: 22 }, VISITED);
  expect(moved.exploredEntrances).toEqual([hidden]);
  expect(hasPracticeCoordinates(hidden)).toBe(false);
  expect(hasPracticeCoordinates(entrance)).toBe(true);
  expect(hasPracticeCoordinates({ latitude: 0, longitude: 181 })).toBe(false);
  expect(
    hasPracticeCoordinates(
      applyPracticeStatus(profile, entrance, GOAL).goalEntrances[1]
    )
  ).toBe(false);
});

it('matches normalized names and IDs without mutating the list', () => {
  const items = [entrance, hidden];
  expect(filterPractice(items, ' eTOi ')).toEqual([entrance]);
  const similar = { id: 221, name: 'Cave 22' };
  expect(filterPractice([...items, similar], ' #22 ')).toEqual([hidden]);
  expect(filterPractice([...items, similar], '22')).toEqual([hidden, similar]);
  expect(filterPractice(items, '22')).toEqual([hidden]);
  expect(filterPractice(items, 'cave')).toEqual([]);
  expect(filterPractice(items, ' ')).toBe(items);
});
