export const buildApiCachePattern = apiOrigin => {
  if (!apiOrigin) return null;
  const escapedOrigin = apiOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Personal snapshots belong to an account, unlike this shared API cache.
  return new RegExp(
    `^${escapedOrigin}/api/(?!v\\d+/account/personal-markers(?:[/?]|$))(?!.*[?&]sw_lat=)`
  );
};
