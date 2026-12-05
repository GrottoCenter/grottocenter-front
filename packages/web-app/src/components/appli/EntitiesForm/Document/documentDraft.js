export const EMPTY_PARENT_SELECTION = {
  parent: null,
  parentPublicationDate: null,
  parentSelectionError: null,
  isParentPending: false
};

export const getPublicationRights = ({
  license = null,
  authorizationDocument = null,
  selectOptionAuthorizationDocument = null
} = {}) => ({
  license,
  authorizationDocument,
  selectOptionAuthorizationDocument
});
