export const active = items => (items ?? []).filter(item => !item.isDeleted);
