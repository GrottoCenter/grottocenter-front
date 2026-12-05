import { useMutation } from '@tanstack/react-query';

import { apiPostWithHeaders } from '@/api/client';
import { fetchWithTrace } from '@/api/transport';
import { checkAndGetStatus } from '@/actions/utils';
import { postLogout } from '@/actions/Login';
import { analyzeDocumentUrl, ssoAuthTokenUrl } from '@/conf/apiRoutes';
import store from '@/store';
import { PDF_LIMITS } from '@/pdf/shared/limits';
import { readTraceId } from '@/utils/traceId';
import {
  DOCUMENT_AI_MAX_FILE_SIZE,
  normalizeDocumentAnalysis
} from '@/utils/documentAnalysis';

const ANALYSIS_TIMEOUT = 5 * 60 * 1000;

const fileSizeError = () =>
  Object.assign(new Error('PDF exceeds the analysis size limit'), {
    status: 413
  });

const loadAnalysisFile = async (file, signal, maxBytes) => {
  if (file instanceof File) {
    if (file.size > maxBytes) throw fileSizeError();
    return file;
  }
  // Hosted attachments are downloaded only after confirmation. Never forward
  // the Grottocenter session or SSO token to a file host.
  const response = await fetchWithTrace(file.completePath, {
    signal,
    credentials: 'omit'
  });
  await checkAndGetStatus(response);
  if (Number(response.headers.get('Content-Length')) > maxBytes) {
    await response.body?.cancel();
    throw fileSizeError();
  }
  const chunks = [];
  let size = 0;
  if (response.body) {
    // pipeTo cancels the download on overflow or cancellation, including when
    // the file host does not expose Content-Length. Never buffer an unbounded PDF.
    await response.body.pipeTo(
      new WritableStream({
        write: chunk => {
          size += chunk.byteLength;
          if (size > maxBytes) throw fileSizeError();
          chunks.push(chunk);
        }
      }),
      { signal }
    );
  }
  signal.throwIfAborted();
  return new File(chunks, file.fileName, { type: 'application/pdf' });
};

export const useAnalyzeDocument = () =>
  useMutation({
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    // An expired AI token is independent of the Grottocenter session. SSO
    // failures below handle session loss; every other error stays in the form.
    meta: { skip401Logout: true, errorPresentation: 'inline' },
    mutationFn: async ({ file, signal, pageRanges }) => {
      const controller = new AbortController();
      const abort = () => controller.abort(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) abort();
      const timeout = setTimeout(
        () => controller.abort(new DOMException('Timeout', 'TimeoutError')),
        ANALYSIS_TIMEOUT
      );
      const authorization = store.getState().login.authorizationHeader;
      try {
        controller.signal.throwIfAborted();
        let upload = await loadAnalysisFile(
          file,
          controller.signal,
          pageRanges === undefined
            ? DOCUMENT_AI_MAX_FILE_SIZE
            : PDF_LIMITS.resourceBytes
        );
        if (pageRanges !== undefined) {
          const { buildArticleAnalysisExcerpt } =
            await import('@/pdf/shared/buildArticleAnalysisExcerpt');
          upload = await buildArticleAnalysisExcerpt(
            upload,
            pageRanges,
            controller.signal
          );
          if (upload.size > DOCUMENT_AI_MAX_FILE_SIZE) throw fileSizeError();
        }
        controller.signal.throwIfAborted();
        let token;
        let traceId;
        try {
          const { data, headers } = await apiPostWithHeaders(
            ssoAuthTokenUrl,
            {
              product: 'documents'
            },
            { signal: controller.signal }
          );
          traceId = readTraceId(headers);
          token = data?.token;
        } catch (error) {
          const failureTraceId = readTraceId(error.headers);
          if (failureTraceId) error.traceId = failureTraceId;
          if (
            error.status === 401 &&
            authorization === store.getState().login.authorizationHeader
          ) {
            store.dispatch(postLogout());
          }
          throw error;
        }
        controller.signal.throwIfAborted();
        if (authorization !== store.getState().login.authorizationHeader) {
          throw new DOMException('Session changed', 'AbortError');
        }
        if (typeof token !== 'string' || !token.trim()) {
          throw Object.assign(new Error('Invalid SSO response'), {
            ...(traceId && { traceId })
          });
        }
        const body = new FormData();
        body.append('file', upload, upload.name);
        // This service has its own token. Never forward the main API's session
        // header or set Content-Type: the browser supplies the multipart boundary.
        const response = await fetch(analyzeDocumentUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            ...(traceId && { 'X-Trace-Id': traceId })
          },
          body,
          signal: controller.signal
        });
        // Read before parsing: a proxy can return an HTML or empty error body.
        // Use the failing request's reference, never the earlier token request's.
        const responseTraceId = readTraceId(response.headers);
        try {
          await checkAndGetStatus(response);
          const result = await response.json();
          controller.signal.throwIfAborted();
          return normalizeDocumentAnalysis(result);
        } catch (error) {
          if (responseTraceId) error.traceId = responseTraceId;
          throw error;
        }
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
      }
    }
  });
