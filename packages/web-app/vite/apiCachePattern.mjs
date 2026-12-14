import { escapeRegex } from './escapeRegex.mjs';

export const buildApiCachePattern = apiOrigin => {
  if (!apiOrigin) return null;
  // vite-plugin-pwa serializes urlPattern: a closure would lose apiOrigin,
  // whereas a RegExp carries the escaped origin into the service worker.
  // Exclude unique sw_lat viewport queries to avoid filling the shared LRU
  // with responses that cannot be reused offline. Personal markers belong to
  // account-scoped snapshots, not this shared cache, even with no-store headers.
  return new RegExp(
    `^${escapeRegex(apiOrigin)}/api/(?!v\\d+/account/personal-markers(?:[/?]|$))(?!.*[?&]sw_lat=)`
  );
};
