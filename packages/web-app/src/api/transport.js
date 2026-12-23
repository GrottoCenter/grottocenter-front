import { API_URL } from '@/conf/apiRoutes';
import { getRouterRelativePathname } from '@/utils/getRouterBasename';
import { getSessionTraceId } from './sessionTraceId';

// Transport only: callers retain their own authentication, parsing and errors.
// Dynamic file URLs can point outside the API, so compare normalized origins
// rather than trusting callers or matching hostname prefixes.
export const fetchWithTrace = async (input, options) => {
  const url = input instanceof Request ? input.url : input;
  const target = new URL(url, window.location.href);
  // Fail closed even if a hot reload disconnects the demo's local providers.
  // The actual SVG and illustrative photos are ordinary static assets.
  if (
    /^\/ui\/topo\/*$/i.test(
      getRouterRelativePathname(window.location.pathname)
    ) &&
    target.pathname.startsWith('/api/')
  ) {
    throw new Error('API access is disabled in the topography POC');
  }
  if (
    !API_URL ||
    target.origin !== new URL(API_URL, window.location.href).origin
  ) {
    return fetch(input, options);
  }

  const headers = new Headers(
    options?.headers ?? (input instanceof Request ? input.headers : undefined)
  );
  headers.set('X-Trace-Id', getSessionTraceId());
  // Fetch forwards custom headers on cross-origin redirects. API endpoints
  // must answer directly so a redirect cannot leak the visit id to a file host.
  return fetch(input, { ...options, headers, redirect: 'error' });
};
