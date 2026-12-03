export const EMPTY_PARENT_SELECTION = {
  parent: null,
  parentPublicationDate: null,
  parentSelectionError: null,
  isParentPending: false,
  inheritedPublicationRights: null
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
