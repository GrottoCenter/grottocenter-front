import { CancelledError } from '@tanstack/react-query';
import store from '../store';
import { postLogout } from '../actions/Login';
import { checkAndGetStatus } from '../actions/utils';
import { fetchWithTrace } from './transport';

// Thin fetch wrapper for React Query's queryFn/mutationFn. Deliberately reuses
// the existing conventions instead of inventing new ones: checkAndGetStatus
// attaches `body` and `status` to the thrown error, which is what the global
// error handler in conf/queryClient.js reads, and what the AGENTS.md error
// contract describes.
//
// The auth header is read from the store at call time, never captured at module
// scope: a query mounted before login must still send the header once the
// session exists.
const authHeaders = () => store.getState().login.authorizationHeader ?? {};

/**
 * Return the current bearer header only for the signed-in account.
 * Missing authorization or a different account returns undefined.
 */
export const getAccountAuthorization = userId => {
  if (userId == null) return undefined;
  const { authTokenDecoded, authorizationHeader } = store.getState().login;
  return authTokenDecoded?.id === userId
    ? authorizationHeader?.Authorization
    : undefined;
};

/**
 * Run a request only for the signed-in account and pin it to that session.
 * Missing or changed sessions throw CancelledError. A current-session 401
 * signs out and throws CancelledError too; callers must filter isCancelledError
 * before reporting failures.
 */
export const apiAsAccount = async (userId, request) => {
  const authorization = getAccountAuthorization(userId);
  if (!authorization) throw new CancelledError();
  try {
    const response = await request();
    if (getAccountAuthorization(userId) !== authorization)
      throw new CancelledError();
    return response;
  } catch (error) {
    if (getAccountAuthorization(userId) !== authorization)
      throw new CancelledError();
    if (error.status === 401) {
      store.dispatch(postLogout());
      throw new CancelledError();
    }
    throw error;
  }
};

// Raw transport for map requests, which own their parsing, retries and errors.
// Only use with Grottocenter API URLs; third-party services stay on fetch.
export const apiFetch = async (url, { headers, ...options } = {}) => {
  const requestHeaders = new Headers(headers);
  Object.entries(authHeaders()).forEach(([name, value]) => {
    requestHeaders.set(name, value);
  });
  const response = await fetchWithTrace(url, {
    ...options,
    headers: requestHeaders
  });
  const authorization = requestHeaders.get('Authorization');
  // Match QueryClient's session-loss flow without letting a late rejection of
  // an old request sign out a user who has since started a different session.
  if (
    response.status === 401 &&
    authorization &&
    authorization === authHeaders().Authorization
  ) {
    store.dispatch(postLogout());
  }
  return response;
};

const jsonHeaders = () => ({
  'Content-Type': 'application/json',
  ...authHeaders()
});

const parseJsonOr204 = async response => {
  if (response.status === 204) return null;
  return response.json();
};

/**
 * GET a JSON resource.
 *
 * Requests pass through the service worker (NetworkFirst), so this may resolve
 * from the offline cache — see the networkMode note in conf/queryClient.js.
 *
 * @param {string} url - absolute URL, built from conf/apiRoutes (makeUrl for query params)
 * @returns {Promise<unknown>} parsed JSON body, or null on 204
 */
export const apiGet = async (url, { signal, cache } = {}) => {
  const response = await fetchWithTrace(url, {
    headers: authHeaders(),
    ...(signal && { signal }),
    ...(cache && { cache })
  });
  await checkAndGetStatus(response);
  return parseJsonOr204(response);
};

/**
 * GET a JSON resource and return both body and the Content-Range header.
 * Used by paginated lists whose total count lives in the response header
 * (notifications, documents queue, …).
 */
export const apiGetWithRange = async (url, { signal } = {}) => {
  const response = await fetchWithTrace(url, {
    headers: authHeaders(),
    ...(signal && { signal })
  });
  await checkAndGetStatus(response);
  const contentRange = response.headers.get('Content-Range');
  const data = await parseJsonOr204(response);
  return { data, contentRange };
};

const send =
  (method, { includeHeaders = false } = {}) =>
  async (url, body, { signal } = {}) => {
    const init = {
      method,
      headers: body != null ? jsonHeaders() : authHeaders(),
      ...(signal && { signal })
    };
    if (body != null) init.body = JSON.stringify(body);
    const response = await fetchWithTrace(url, init);
    try {
      await checkAndGetStatus(response);
      const data = await parseJsonOr204(response);
      return includeHeaders ? { data, headers: response.headers } : data;
    } catch (error) {
      if (includeHeaders) error.headers = response.headers;
      throw error;
    }
  };

/**
 * POST a JSON body and return the parsed response.
 *
 * Same conventions as apiGet: auth header read at call time, errors thrown
 * with `body`/`status` attached so the QueryClient's onError sees the same
 * shape whether the failure came from a query or a mutation.
 */
export const apiPost = send('POST');

/** POST JSON and return a downloadable file instead of parsing JSON. */
export const apiPostBlob = async (url, body, { signal } = {}) => {
  const response = await apiFetch(url, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(body),
    ...(signal && { signal })
  });
  await checkAndGetStatus(response);
  return response.blob();
};

/** POST JSON and return its parsed body and readable response headers. */
export const apiPostWithHeaders = send('POST', { includeHeaders: true });

/** PUT a JSON body. */
export const apiPut = send('PUT');

/** PATCH a JSON body. */
export const apiPatch = send('PATCH');

/**
 * DELETE a resource. Body is optional — some deletes carry a reason payload,
 * most do not.
 */
export const apiDelete = send('DELETE');

// Multipart FormData sends. The browser must set Content-Type itself so the
// multipart boundary is included — never merge jsonHeaders() here.
const sendFormData = method => async (url, formData) => {
  const response = await fetchWithTrace(url, {
    method,
    body: formData,
    headers: authHeaders()
  });
  await checkAndGetStatus(response);
  return parseJsonOr204(response);
};

/**
 * POST a multipart FormData payload (file uploads, document submissions).
 * Same error contract as apiPost — throws with body/status attached.
 */
export const apiPostForm = sendFormData('POST');

/** PUT a multipart FormData payload. */
export const apiPutForm = sendFormData('PUT');
