export const getPointAssociationUrl = association =>
  association.type === 'entrance'
    ? `/ui/entrances/${association.id}`
    : `/ui/caves/${association.id}`;

// DELETE this entire fallback after the coordinated deployment of
// https://github.com/GrottoCenter/grottocenter-api/issues/1978.
// Until then, caveId + the cave's displayable entrances reproduce the future
// entrance/network presentation. No entrance means no displayable association.
const getLegacyAssociation = cave => {
  const entrances = (cave?.entrances ?? []).filter(
    entrance => entrance.id != null && !entrance.isDeleted
  );
  if (entrances.length === 1) {
    return { ...entrances[0], type: 'entrance' };
  }
  if (entrances.length > 1) {
    return { type: 'network', id: cave.id, name: cave.name };
  }
  return null;
};

export const getPointAssociation = (point, cave) => {
  if (point?.entrance) return { ...point.entrance, type: 'entrance' };
  if (point?.network) return { ...point.network, type: 'network' };
  // #1696 / grottocenter-api#1978: remove getLegacyAssociation, the cave
  // argument and both returns below. End with "return null" after the two
  // object checks. Until then, explicit nulls must suppress legacy inference.
  if (!point || 'entrance' in point || 'network' in point) return null;

  return point.caveId ? getLegacyAssociation(cave) : null;
};
