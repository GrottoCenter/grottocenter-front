import { PROTECTED_AUTHOR_LABEL_IDS } from './personConstants';

export const getDocumentAuthorName = (author, formatMessage) => {
  const specialLabelId = PROTECTED_AUTHOR_LABEL_IDS[Number(author.id)];
  if (specialLabelId)
    return formatMessage?.({ id: specialLabelId }) ?? author.nickname;

  const name = author.name?.trim();
  const surname = author.surname?.trim();
  return name && surname ? `${name} ${surname}` : author.nickname;
};
