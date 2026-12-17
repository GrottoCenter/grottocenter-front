import { PROTECTED_AUTHOR_LABEL_IDS } from './personConstants';

export const getDocumentAuthorLabels = formatMessage =>
  Object.fromEntries(
    Object.values(PROTECTED_AUTHOR_LABEL_IDS).map(id => [
      id,
      formatMessage({ id })
    ])
  );

export const getDocumentAuthorName = (author, labels = {}) => {
  const specialLabelId = PROTECTED_AUTHOR_LABEL_IDS[Number(author.id)];
  if (specialLabelId) return labels[specialLabelId] ?? author.nickname;

  const name = author.name?.trim();
  const surname = author.surname?.trim();
  return name && surname ? `${name} ${surname}` : author.nickname;
};
