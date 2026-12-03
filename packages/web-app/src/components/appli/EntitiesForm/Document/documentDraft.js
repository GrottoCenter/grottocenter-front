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

export const getDocumentLicenseSource = (document, rules, hasRetainedFile) => {
  if (rules.hasGrantedLicense) return 'granted';
  const hasSharing =
    rules.hasCollectionSharing ||
    (rules.hasFileSharing &&
      (hasRetainedFile || document.authorizationDocument?.id));
  if (hasSharing && document.selectOptionAuthorizationDocument)
    return 'sharing';
  return document.id ? 'stored' : null;
};
