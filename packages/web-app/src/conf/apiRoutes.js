export const apiVersion = 'v1';
export const API_URL = import.meta.env.VITE_API_URL;
const API_BASE_PATH = `${API_URL}/api/${apiVersion}`;

// ===== Points urls
export const pointsUrl = `${API_BASE_PATH}/points`;
export const pointUrl = id => `${pointsUrl}/${id}`;
export const deletePointUrl = (id, isPermanent = false) =>
  `${pointUrl(id)}${isPermanent ? '?isPermanent=1' : ''}`;
export const restorePointUrl = id => `${pointUrl(id)}/restore`;
export const pointDocumentsUrl = id => `${pointUrl(id)}/documents`;
export const pointPositionsUrl = id => `${pointUrl(id)}/positions`;
export const filePointsUrl = fileId =>
  `${API_BASE_PATH}/files/${fileId}/points?pageNumber=1`;
export const pointFilePositionUrl = (pointId, fileId) =>
  `${pointUrl(pointId)}/file-positions/${fileId}`;
export const pointDocumentUrl = (pointId, documentId) =>
  `${pointUrl(pointId)}/documents/${documentId}`;

export const dynamicNumbersUrl = {
  documents: `${API_BASE_PATH}/documents/count`,
  entrances: `${API_BASE_PATH}/entrances/count`,
  massifs: `${API_BASE_PATH}/massifs/count`,
  officialPartners: `${API_BASE_PATH}/partners/count`,
  organizations: `${API_BASE_PATH}/organizations/count`,
  publicEntrances: `${API_BASE_PATH}/entrances/publicCount`,
  users: `${API_BASE_PATH}/cavers/users/count`,
  countries: `${API_BASE_PATH}/countries/count`
};

export const cumulatedLengthUrl = `${API_BASE_PATH}/caves/cumulated-length`;

// ===== Auth urls
export const accountUrl = `${API_BASE_PATH}/account`;
export const accountAvatarUrl = `${accountUrl}/avatar`;
export const organizationAvatarUrl = id =>
  `${API_BASE_PATH}/organizations/${id}/avatar`;
export const changePasswordUrl = `${API_BASE_PATH}/account/password`;
export const changeEmailUrl = `${API_BASE_PATH}/account/email`;
export const notificationPreferencesUrl = `${API_BASE_PATH}/account/notifications`;
export const personalMarkersUrl = `${API_BASE_PATH}/account/personal-markers`;
export const personalMarkerUrl = id => `${personalMarkersUrl}/${id}`;
export const loginUrl = `${API_BASE_PATH}/login`;
export const logoutUrl = `${API_BASE_PATH}/logout`;
export const signUpUrl = `${API_BASE_PATH}/signup`;
export const forgotPasswordUrl = `${API_BASE_PATH}/forgotPassword`;
export const verifyEmailUrl = token =>
  `${API_BASE_PATH}/verify-email?token=${token}`;
export const resendVerificationEmailUrl = `${API_BASE_PATH}/resend-verification-email`;

// ===== SSO urls
export const ssoAuthTokenUrl = `${API_BASE_PATH}/sso/auth-token`;
export const analyzeDocumentUrl = `${
  import.meta.env.VITE_AI_URL || 'https://ai.grottocenter.org'
}/documents/analyze`;

// ===== MFA urls
export const mfaEnrollUrl = `${API_BASE_PATH}/mfa/enroll`;
export const mfaVerifyUrl = `${API_BASE_PATH}/mfa/verify`;
export const mfaResetUrl = `${API_BASE_PATH}/mfa/reset`;

// ===== Core collection urls
export const deletedEntityCollectionUrls = Object.fromEntries(
  [
    'organizations',
    'entrances',
    'massifs',
    'caves',
    'guidelines',
    'documents'
  ].map(resource => [resource, `${API_BASE_PATH}/${resource}`])
);

// ===== Caves urls
export const getCaveUrl = `${API_BASE_PATH}/caves/`;
export const postCreateCaveUrl = `${API_BASE_PATH}/caves`;
export const putCaveUrl = caveId => `${API_BASE_PATH}/caves/${caveId}`;
export const deleteCaveUrl = (caveId, { entityId, isPermanent = false }) =>
  `${API_BASE_PATH}/caves/${caveId}?${[
    isPermanent ? 'isPermanent=1' : '',
    entityId ? `entityId=${entityId}` : ''
  ]
    .filter(e => e)
    .join('&')}`;
export const restoreCaveUrl = caveId =>
  `${API_BASE_PATH}/caves/${caveId}/restore`;

// ===== Countries urls
export const getCountryUrl = countryId =>
  `${API_BASE_PATH}/countries/${countryId}`;
export const getStatisticsCountryUrl = countryId =>
  `${API_BASE_PATH}/countries/${countryId}/statistics`;
export const getCountryEntrancesUrl = (countryId, { limit, offset } = {}) => {
  const params = new URLSearchParams();
  if (limit !== undefined) params.append('limit', limit);
  if (offset !== undefined) params.append('offset', offset);
  const query = params.toString();
  return `${API_BASE_PATH}/entrances/with-quality/countries/${countryId}${query ? `?${query}` : ''}`;
};
export const getRegionUrl = (countryId, regionId) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}`;
export const getStatisticsRegionUrl = (countryId, regionId) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}/statistics`;
export const getRegionEntrancesUrl = (
  countryId,
  regionId,
  { limit, offset } = {}
) => {
  const params = new URLSearchParams();
  if (limit !== undefined) params.append('limit', limit);
  if (offset !== undefined) params.append('offset', offset);
  const query = params.toString();
  return `${API_BASE_PATH}/entrances/with-quality/countries/${countryId}/regions/${regionId}${query ? `?${query}` : ''}`;
};
export const putCountryOrganizationUrl = (countryId, organizationId) =>
  `${API_BASE_PATH}/countries/${countryId}/organizations/${organizationId}`;
export const deleteCountryOrganizationUrl = (countryId, organizationId) =>
  `${API_BASE_PATH}/countries/${countryId}/organizations/${organizationId}`;
export const putRegionOrganizationUrl = (countryId, regionId, organizationId) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}/organizations/${organizationId}`;
export const deleteRegionOrganizationUrl = (
  countryId,
  regionId,
  organizationId
) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}/organizations/${organizationId}`;

// ===== Descriptions urls
export const postDescriptionUrl = `${API_BASE_PATH}/descriptions`;
export const putDescriptionUrl = descriptionId =>
  `${API_BASE_PATH}/descriptions/${descriptionId}`;
export const deleteDescriptionUrl = (descriptionId, isPermanent = false) =>
  `${API_BASE_PATH}/descriptions/${descriptionId}?${
    isPermanent ? 'isPermanent=1' : ''
  }`;
export const restoreDescriptionUrl = descriptionId =>
  `${API_BASE_PATH}/descriptions/${descriptionId}/restore`;
export const moveDescriptionRelevanceUrl = descriptionId =>
  `${API_BASE_PATH}/descriptions/${descriptionId}/move-relevance`;

// ===== Comments urls
export const postCommentUrl = `${API_BASE_PATH}/comments`;
export const putCommentUrl = commentId =>
  `${API_BASE_PATH}/comments/${commentId}`;
export const deleteCommentUrl = (commentId, isPermanent = false) =>
  `${API_BASE_PATH}/comments/${commentId}?${
    isPermanent ? 'isPermanent=1' : ''
  }`;
export const restoreCommentUrl = commentId =>
  `${API_BASE_PATH}/comments/${commentId}/restore`;
export const moveCommentRelevanceUrl = commentId =>
  `${API_BASE_PATH}/comments/${commentId}/move-relevance`;

// ===== Riggings urls
export const postRiggingsUrl = `${API_BASE_PATH}/riggings`;
export const putRiggingsUrl = riggingsId =>
  `${API_BASE_PATH}/riggings/${riggingsId}`;
export const deleteRiggingsUrl = (riggingsId, isPermanent = false) =>
  `${API_BASE_PATH}/riggings/${riggingsId}?${
    isPermanent ? 'isPermanent=1' : ''
  }`;
export const restoreRiggingsUrl = riggingsId =>
  `${API_BASE_PATH}/riggings/${riggingsId}/restore`;
export const moveRiggingRelevanceUrl = riggingId =>
  `${API_BASE_PATH}/riggings/${riggingId}/move-relevance`;

// ===== Documents urls
export const getDocumentChildrenUrl = documentId =>
  `${API_BASE_PATH}/documents/${documentId}/children`;
export const getDocumentsUrl = `${API_BASE_PATH}/documents`;
export const getDocumentDetailsUrl = `${API_BASE_PATH}/documents/`;
export const getDocumentTypesUrl = `${API_BASE_PATH}/documents/types`;
export const postDocumentUrl = `${API_BASE_PATH}/documents`;
export const processDocumentIdsUrl = `${API_BASE_PATH}/documents/validate`;
export const putDocumentUrl = documentId =>
  `${API_BASE_PATH}/documents/${documentId}`;
export const deleteDocumentUrl = (
  documentId,
  { entityId, isPermanent = false }
) =>
  `${API_BASE_PATH}/documents/${documentId}?${[
    isPermanent ? 'isPermanent=1' : '',
    entityId ? `entityId=${entityId}` : ''
  ]
    .filter(e => e)
    .join('&')}`;
export const restoreDocumentUrl = documentId =>
  `${API_BASE_PATH}/documents/${documentId}/restore`;

export const identifierTypesUrl = `${API_BASE_PATH}/documents/identifierTypes`;
export const subjectsUrl = `${API_BASE_PATH}/documents/subjects`;
export const subjectsSearchUrl = `${API_BASE_PATH}/documents/subjects/search/logical/or`;

// ===== Duplicates urls
export const createNewEntranceFromDuplicateUrl = id =>
  `${API_BASE_PATH}/entrances/from-duplicate/${id}`;
export const createNewDocumentFromDuplicateUrl = id =>
  `${API_BASE_PATH}/documents/from-duplicate/${id}`;

export const getDuplicatesDocumentUrl = `${API_BASE_PATH}/document-duplicates`;
export const getDuplicatesEntranceUrl = `${API_BASE_PATH}/entrance-duplicates`;
export const getDuplicateDocumentUrl = duplicateId =>
  `${API_BASE_PATH}/document-duplicates/${duplicateId}`;
export const getDuplicateEntranceUrl = duplicateId =>
  `${API_BASE_PATH}/entrance-duplicates/${duplicateId}`;

export const deleteDuplicatesDocumentUrl = `${API_BASE_PATH}/document-duplicates`;
export const deleteDuplicatesEntranceUrl = `${API_BASE_PATH}/entrance-duplicates`;
export const deleteDuplicateDocumentUrl = id =>
  `${API_BASE_PATH}/document-duplicates/${id}`;
export const deleteDuplicateEntranceUrl = id =>
  `${API_BASE_PATH}/entrance-duplicates/${id}`;

// ===== Entrances urls
export const getRandomEntranceUrl = `${API_BASE_PATH}/entrances/findRandom`;
export const getEntranceUrl = `${API_BASE_PATH}/entrances/`;
export const entranceDetailPath = `${API_BASE_PATH}/entrances/`;
export const postCreateEntranceUrl = `${API_BASE_PATH}/entrances`;
export const putEntranceUrl = entranceId =>
  `${API_BASE_PATH}/entrances/${entranceId}`;
export const deleteEntranceUrl = (
  entranceId,
  { entityId, isPermanent = false }
) =>
  `${API_BASE_PATH}/entrances/${entranceId}?${[
    isPermanent ? 'isPermanent=1' : '',
    entityId ? `entityId=${entityId}` : ''
  ]
    .filter(e => e)
    .join('&')}`;
export const restoreEntranceUrl = entranceId =>
  `${API_BASE_PATH}/entrances/${entranceId}/restore`;

// ===== Geoloc urls
export const getMapCavesUrl = `${API_BASE_PATH}/geoloc/networks`;
export const getMapCavesCoordinatesUrl = `${API_BASE_PATH}/geoloc/networksCoordinates`;
export const getMapEntrancesUrl = `${API_BASE_PATH}/geoloc/entrances`;
export const getMapEntrancesCoordinatesUrl = `${API_BASE_PATH}/geoloc/entrancesCoordinates`;
export const getMapPointsUrl = `${API_BASE_PATH}/geoloc/points`;
export const getMapPointsCoordinatesUrl = `${API_BASE_PATH}/geoloc/pointsCoordinates`;
export const getMapGrottosUrl = `${API_BASE_PATH}/geoloc/organizations`;
export const getMapMassifsUrl = `${API_BASE_PATH}/geoloc/massifs`;
export const getMapMassifsCoordinatesUrl = `${API_BASE_PATH}/geoloc/massifsCoordinates`;

// ===== Guidelines urls
export const getGuidelinesUrl = `${API_BASE_PATH}/guidelines`;
export const getGuidelineUrl = guidelineId =>
  `${API_BASE_PATH}/guidelines/${guidelineId}`;
export const postGuidelineUrl = `${API_BASE_PATH}/guidelines`;
export const patchGuidelineUrl = guidelineId =>
  `${API_BASE_PATH}/guidelines/${guidelineId}`;
export const deleteGuidelineUrl = (guidelineId, isPermanent = false) =>
  `${API_BASE_PATH}/guidelines/${guidelineId}${
    isPermanent ? '?isPermanent=1' : ''
  }`;
export const restoreGuidelineUrl = guidelineId =>
  `${API_BASE_PATH}/guidelines/${guidelineId}/restore`;
export const rollbackGuidelineUrl = (guidelineId, snapshotId) =>
  `${API_BASE_PATH}/guidelines/${guidelineId}/rollback/${snapshotId}`;

// ===== Histories urls
export const postHistoryUrl = `${API_BASE_PATH}/histories`;
export const putHistoryUrl = historyId =>
  `${API_BASE_PATH}/histories/${historyId}`;
export const deleteHistoryUrl = (historyId, isPermanent = false) =>
  `${API_BASE_PATH}/histories/${historyId}?${
    isPermanent ? 'isPermanent=1' : ''
  }`;
export const restoreHistoryUrl = historyId =>
  `${API_BASE_PATH}/histories/${historyId}/restore`;
export const moveHistoryRelevanceUrl = historyId =>
  `${API_BASE_PATH}/histories/${historyId}/move-relevance`;

// ===== Locations urls
export const postLocationUrl = `${API_BASE_PATH}/locations`;
export const putLocationUrl = locationId =>
  `${API_BASE_PATH}/locations/${locationId}`;
export const deleteLocationUrl = (locationId, isPermanent = false) =>
  `${API_BASE_PATH}/locations/${locationId}?${
    isPermanent ? 'isPermanent=1' : ''
  }`;
export const restoreLocationUrl = locationId =>
  `${API_BASE_PATH}/locations/${locationId}/restore`;
export const moveLocationRelevanceUrl = locationId =>
  `${API_BASE_PATH}/locations/${locationId}/move-relevance`;
// ===== Snapshots urls
export const getSnapshotsUrl = (typeId, typeName, isNetwork, getAll) =>
  `${API_BASE_PATH}/${typeName}/${typeId}/${
    getAll ? 'all-snapshots' : 'snapshots'
  }${isNetwork ? `?isNetwork=${isNetwork}` : ''}`;

// ===== Massifs urls
export const getMassifUrl = `${API_BASE_PATH}/massifs/`;
export const postCreateMassifUrl = `${API_BASE_PATH}/massifs/`;
export const putMassifUrl = massifId => `${API_BASE_PATH}/massifs/${massifId}`;
export const getStatisticsMassifUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/statistics`;
export const getMassifEntrancesUrl = (massifId, { limit, offset } = {}) => {
  const params = new URLSearchParams();
  if (limit !== undefined) params.append('limit', limit);
  if (offset !== undefined) params.append('offset', offset);
  const query = params.toString();
  return `${API_BASE_PATH}/entrances/with-quality/massifs/${massifId}${query ? `?${query}` : ''}`;
};
export const deleteMassifUrl = (massifId, { entityId, isPermanent = false }) =>
  `${API_BASE_PATH}/massifs/${massifId}?${[
    isPermanent ? 'isPermanent=1' : '',
    entityId ? `entityId=${entityId}` : ''
  ]
    .filter(e => e)
    .join('&')}`;
export const restoreMassifUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/restore`;
export const markMassifSensitiveUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/mark-sensitive`;
export const unmarkMassifSensitiveUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/unmark-sensitive`;
export const previewMassifSensitiveUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/preview-sensitive`;

export const putMassifOrganizationUrl = (massifId, organizationId) =>
  `${API_BASE_PATH}/massifs/${massifId}/organizations/${organizationId}`;
export const deleteMassifOrganizationUrl = (massifId, organizationId) =>
  `${API_BASE_PATH}/massifs/${massifId}/organizations/${organizationId}`;

// ===== Notifications urls
export const countUnreadNotificationsUrl = `${API_URL}/api/${apiVersion}/notifications/unread/count`;
export const fetchNotificationsUrl = `${API_URL}/api/${apiVersion}/notifications`;
export const readNotificationUrl = notificationId =>
  `${API_URL}/api/${apiVersion}/notifications/${notificationId}/read`;
export const readAllNotificationsUrl = `${API_URL}/api/${apiVersion}/notifications/read`;

// ===== Messaging urls
export const postMessageUrl = `${API_BASE_PATH}/messages`;
export const getConversationsUrl = `${API_BASE_PATH}/messages/conversations`;
export const getArchivedConversationsUrl = `${API_BASE_PATH}/messages/conversations/archived`;
export const getConversationMessagesUrl = id =>
  `${API_BASE_PATH}/messages/conversations/${id}`;
export const archiveConversationUrl = id =>
  `${API_BASE_PATH}/messages/conversations/${id}/archive`;
export const unarchiveConversationUrl = id =>
  `${API_BASE_PATH}/messages/conversations/${id}/unarchive`;
export const countUnreadMessagesUrl = `${API_BASE_PATH}/messages/unread/count`;

// ===== Organizations urls
export const getOrganizationsUrl = `${API_BASE_PATH}/organizations`;
export const getOrganizationUrl = `${API_BASE_PATH}/organizations/`;
export const postOrganizationUrl = `${API_BASE_PATH}/organizations`;
export const putOrganizationUrl = organizationId =>
  `${API_BASE_PATH}/organizations/${organizationId}`;
export const deleteOrganizationUrl = (
  organizationId,
  { entityId, isPermanent = false }
) =>
  `${API_BASE_PATH}/organizations/${organizationId}?${[
    isPermanent ? 'isPermanent=1' : '',
    entityId ? `entityId=${entityId}` : ''
  ]
    .filter(e => e)
    .join('&')}`;
export const restoreOrganizationUrl = organizationId =>
  `${API_BASE_PATH}/organizations/${organizationId}/restore`;
export const joinOrganizationUrl = (caverId, organizationId) =>
  `${API_BASE_PATH}/cavers/${caverId}/organizations/${organizationId}`;
export const leaveOrganizationUrl = (caverId, organizationId) =>
  `${API_BASE_PATH}/cavers/${caverId}/organizations/${organizationId}`;
export const linkCaveToOrganizationUrl = (caveId, organizationId) =>
  `${API_BASE_PATH}/caves/${caveId}/organizations/${organizationId}`;
export const unlinkCaveFromOrganizationUrl = (caveId, organizationId) =>
  `${API_BASE_PATH}/caves/${caveId}/organizations/${organizationId}`;

// ===== Persons / cavers urls
export const getGroupsUrl = `${API_BASE_PATH}/cavers/groups`;
export const getBannedCaversUrl = `${API_BASE_PATH}/cavers/banned`;
export const getInvalidEmailCaversUrl = `${API_BASE_PATH}/cavers/invalid-mail`;
export const getCaverUrl = `${API_BASE_PATH}/cavers/`;
export const postPersonUrl = `${API_BASE_PATH}/cavers`;
export const postPersonGroupsUrl = userId =>
  `${API_BASE_PATH}/cavers/${userId}/groups`;
export const putCaverUrl = userId => `${API_BASE_PATH}/cavers/${userId}`;
export const getDbExportUrls = `${API_BASE_PATH}/cavers/export/db`;
export const banCaverUrl = caverId => `${API_BASE_PATH}/cavers/${caverId}/ban`;
export const unbanCaverUrl = caverId =>
  `${API_BASE_PATH}/cavers/${caverId}/unban`;
export const deletePersonUrl = (userId, entityId) =>
  `${API_BASE_PATH}/cavers/${userId}?${entityId ? `entityId=${entityId}` : ''}`;
export const entrancePracticeUrl = (entranceId, caverId) =>
  `${API_BASE_PATH}/entrances/${entranceId}/cavers/${caverId}/practice`;

// ===== RSS urls
export const frenchRssUrl = `${API_URL}/api/rss/FR`;
export const englishRssUrl = `${API_URL}/api/rss/EN`;

// ===== Search urls
export const advancedSearchUrl = `${API_BASE_PATH}/advanced-search`;
export const advancedSearchExportUrl = `${API_BASE_PATH}/advanced-search/export`;
export const fieldSearchUrl = `${API_BASE_PATH}/field-search`;
export const quickSearchUrl = `${API_BASE_PATH}/search`;

// ===== Subscriptions urls
export const getSubscriptionsUrl = caverId =>
  `${API_BASE_PATH}/cavers/${caverId}/subscriptions`;
export const subscribeToMassifUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/subscribe`;
export const unsubscribeFromMassifUrl = massifId =>
  `${API_BASE_PATH}/massifs/${massifId}/unsubscribe`;
export const subscribeToCountryUrl = countryId =>
  `${API_BASE_PATH}/countries/${countryId}/subscribe`;
export const unsubscribeFromCountryUrl = countryId =>
  `${API_BASE_PATH}/countries/${countryId}/unsubscribe`;
export const subscribeToRegionUrl = (countryId, regionId) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}/subscribe`;
export const unsubscribeFromRegionUrl = (countryId, regionId) =>
  `${API_BASE_PATH}/countries/${countryId}/regions/${regionId}/unsubscribe`;

// ===== Substances urls
export const substancesUrl = `${API_BASE_PATH}/substances`;
export const substancesSearchUrl = search =>
  `${API_BASE_PATH}/substances?search=${encodeURIComponent(search)}`;

// ===== Observations urls
export const observationsImportUrl = `${API_BASE_PATH}/observations/import`;

// ===== Devices urls
export const devicesUrl = `${API_BASE_PATH}/devices`;
export const devicesSearchUrl = `${API_BASE_PATH}/devices/search`;
export const getDeviceUrl = deviceId => `${API_BASE_PATH}/devices/${deviceId}`;
export const deviceConfigurationsUrl = deviceId =>
  `${API_BASE_PATH}/devices/${deviceId}/configurations`;

// ===== ImportCSV urls
export const checkRowsEntrancesUrl = `${API_BASE_PATH}/entrances/check-rows`;
export const checkRowsDocumentsUrl = `${API_BASE_PATH}/documents/check-rows`;
export const importRowsEntrancesUrl = `${API_BASE_PATH}/entrances/import-rows`;
export const importRowsDocumentsUrl = `${API_BASE_PATH}/documents/import-rows`;
export const jobStatusUrl = batchId => `${API_BASE_PATH}/jobs/${batchId}`;

// ===== Misc urls
export const swaggerUrl = `${API_BASE_PATH}/swagger.yaml`;

export const getProjectionsUrl = `${API_URL}/api/convert`;
export const getForCarouselUrl = `${API_BASE_PATH}/partners/findForCarousel`;

export const getLanguagesUrl = `${API_BASE_PATH}/languages`;
export const regionsSearchUrl = `${API_BASE_PATH}/regions/search/logical/or`;
export const getLicensesUrl = `${API_BASE_PATH}/licenses`;
export const getFileFormatsUrl = `${API_BASE_PATH}/file-formats`;

export const putEntranceWithNewEntitiesUrl = entranceId =>
  `${API_BASE_PATH}/entrances/${entranceId}/new-entities`;
export const putDocumentyWithNewEntitiesUrl = docId =>
  `${API_BASE_PATH}/documents/${docId}/new-entities`;

export const patchNameUrl = id => `${API_BASE_PATH}/names/${id}`;
export const associateDocumentToEntranceUrl = (entranceId, documentId) =>
  `${API_BASE_PATH}/entrances/${entranceId}/documents/${documentId}`;
export const associateDocumentToCaveUrl = (caveId, documentId) =>
  `${API_BASE_PATH}/caves/${caveId}/documents/${documentId}`;
export const associateDocumentToMassifUrl = (massifId, documentId) =>
  `${API_BASE_PATH}/massifs/${massifId}/documents/${documentId}`;
export const moveEntranceToCaveUrl = (entranceId, caveId) =>
  `${API_BASE_PATH}/entrances/${entranceId}/cave/${caveId}`;

export const getRecentChanges = `${API_BASE_PATH}/changes/recent`;
