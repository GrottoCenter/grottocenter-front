import { PROTECTED_AUTHOR_LABEL_IDS } from './personConstants';

export const getDocumentAuthorName = (author, labels = {}) => {
  const specialLabelId = PROTECTED_AUTHOR_LABEL_IDS[Number(author.id)];
  if (specialLabelId) {
    const label =
      typeof labels === 'function'
        ? labels({ id: specialLabelId })
        : labels[specialLabelId];
    return label ?? author.nickname;
  }

  const name = author.name?.trim();
  const surname = author.surname?.trim();
  return name && surname ? `${name} ${surname}` : author.nickname;
};
