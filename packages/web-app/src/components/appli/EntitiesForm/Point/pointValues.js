const coordinate = value => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.replace(',', '.'));
};

export const pointFormValues = values => ({
  label: values?.label ?? '',
  description: values?.description ?? '',
  underground: values?.underground ?? null,
  cave: values?.caveId
    ? { id: values.caveId, name: String(values.caveId) }
    : null,
  latitude: values?.latitude ?? '',
  longitude: values?.longitude ?? ''
});

export const pointDraft = ({ cave, ...values }) => ({
  ...values,
  caveId: cave?.id != null ? Number(cave.id) : null
});

export const pointPayload = (draft, includeDescription = true) => {
  const {
    label,
    description,
    underground,
    caveId,
    latitude,
    longitude,
    includeUndergroundCoordinates
  } = draft;
  const body = { label: label.trim(), underground, caveId };
  if (underground === false || includeUndergroundCoordinates) {
    body.latitude = coordinate(latitude);
    body.longitude = coordinate(longitude);
  }
  if (includeDescription) body.description = description?.trim() || null;
  return body;
};
