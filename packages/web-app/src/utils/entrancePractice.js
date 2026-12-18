import { normalizeName } from './nameSimilarity';

export const GOAL = 'goal';
export const VISITED = 'visited';
export const NONE = 'none';

const PRACTICE_LISTS = {
  [GOAL]: 'goalEntrances',
  [VISITED]: 'exploredEntrances'
};

export const getPracticeStatus = (person, id) => {
  if (!person || id == null) return null;
  return (
    Object.keys(PRACTICE_LISTS).find(status =>
      person[PRACTICE_LISTS[status]]?.some(
        item => String(item.id) === String(id)
      )
    ) ?? NONE
  );
};

export const filterPractice = (entrances, search) => {
  const exactId = typeof search === 'string' && search.trim().match(/^#(\d+)$/);
  if (exactId) return entrances.filter(({ id }) => String(id) === exactId[1]);
  const query = normalizeName(search);
  if (!query) return entrances;
  return entrances.filter(
    ({ name, id }) =>
      normalizeName(name).includes(query) || String(id).includes(query)
  );
};

export const hasPracticeCoordinates = ({ latitude, longitude }) =>
  Number.isFinite(latitude) &&
  Math.abs(latitude) <= 90 &&
  Number.isFinite(longitude) &&
  Math.abs(longitude) <= 180;

export const getPracticeRecord = (person, id, status) =>
  person?.[PRACTICE_LISTS[status]]?.find(
    item => String(item.id) === String(id)
  );

// A 204 confirms membership only. Keep the profile's own coordinates when
// moving a record. Never copy coordinates from search or an entrance detail.
export const applyPracticeStatus = (
  person,
  entrance,
  status,
  previousRecord
) => {
  if (!person) return person;
  const matches = item => String(item.id) === String(entrance.id);
  const updated = { ...person };
  let record;
  Object.values(PRACTICE_LISTS).forEach(key => {
    const list = person[key] ?? [];
    record ??= list.find(matches);
    updated[key] = list.filter(item => !matches(item));
  });
  if (status !== NONE) {
    updated[PRACTICE_LISTS[status]].push(
      record ?? previousRecord ?? { id: entrance.id, name: entrance.name }
    );
  }
  return updated;
};
