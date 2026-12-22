export const getPointAssociationUrl = association =>
  association.type === 'entrance'
    ? `/ui/entrances/${association.id}`
    : `/ui/caves/${association.id}`;

export const targetParams = association =>
  association?.id && ['entrance', 'network'].includes(association.type)
    ? { [`${association.type}Id`]: Number(association.id) }
    : {};

export const sameTarget = (a, b) => a?.type === b?.type && a?.id === b?.id;

// Only resolve a cave for an explicit selection or an import constraint.
// Point records already carry the API's public association.
export const caveTarget = cave => {
  if (!cave?.id || cave.isDeleted || cave.redirectTo) return null;
  const entrances = cave.entrances?.filter(
    e => e.id && !e.isDeleted && !e.redirectTo
  );
  if (!entrances?.length) return null;
  const isNetwork = entrances.length > 1;
  const { id, name } = isNetwork ? cave : entrances[0];
  return { type: isNetwork ? 'network' : 'entrance', id, name };
};

export const entranceTarget = entrance => {
  if (
    !entrance?.id ||
    entrance.isDeleted ||
    entrance.redirectTo ||
    !entrance.cave?.id ||
    entrance.cave.isDeleted
  )
    return null;
  if (entrance.cave.entrances?.length) return caveTarget(entrance.cave);
  return { type: 'entrance', id: entrance.id, name: entrance.name };
};
