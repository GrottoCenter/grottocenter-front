import { active } from './active';

export const getEntranceDocuments = entrance => {
  const documentsById = new Map();
  (entrance?.documents ?? []).forEach(document => {
    documentsById.set(document.id, document);
  });
  (entrance?.caveDocuments ?? []).forEach(document => {
    if (!documentsById.has(document.id))
      documentsById.set(document.id, { ...document, isLinkedToCave: true });
  });
  return active([...documentsById.values()]);
};
