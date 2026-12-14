import { escapeRegex } from './escapeRegex.mjs';

export const buildApiCachePattern = apiOrigin => {
  if (!apiOrigin) return null;
  // vite-plugin-pwa serializes urlPattern: a closure would lose apiOrigin,
  // whereas a RegExp carries the escaped origin into the service worker.
  // Exclude unique sw_lat viewport queries to avoid filling the shared LRU
  // with responses that cannot be reused offline.
  // Exclude personal markers too: all accounts share this cache, and Workbox
  // stores a response even when it carries Cache-Control: no-store. Their
  // offline copy is the account-scoped snapshot (utils/personalMarkers.js).
  return new RegExp(
    `^${escapeRegex(apiOrigin)}/api/(?!v\\d+/account/personal-markers(?:[/?]|$))(?!.*[?&]sw_lat=)`
  );
};
