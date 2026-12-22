const coordinate = value => {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.replace(',', '.'));
};

export const pointFormValues = values => ({
  label: values?.label ?? '',
  description: values?.description ?? '',
  underground: values?.underground ?? null,
  association: values?.association ?? null,
  latitude: values?.latitude ?? '',
  longitude: values?.longitude ?? ''
});

export const pointPayload = (draft, includeDescription = true) => {
  const {
    label,
    description,
    underground,
    latitude,
    longitude,
    includeUndergroundCoordinates
  } = draft;
  const body = { label: label.trim(), underground };
  if (underground === false || includeUndergroundCoordinates) {
    body.latitude = coordinate(latitude);
    body.longitude = coordinate(longitude);
  }
  if (includeDescription) body.description = description?.trim() || null;
  return body;
};
