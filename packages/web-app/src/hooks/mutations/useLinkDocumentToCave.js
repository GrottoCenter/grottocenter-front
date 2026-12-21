import { useMutation, useQueryClient } from '@tanstack/react-query';
import associateAll from '@/api/associateAll';
import { apiDelete } from '@/api/client';
import {
  caveKeys,
  documentKeys,
  entranceKeys,
  isEntranceDetailQuery
} from '@/api/queryKeys';
import { associateDocumentToCaveUrl } from '@/conf/apiRoutes';

const invalidateCaveDocuments = (queryClient, caveId, documentIds) => {
  const queryKey = caveKeys.detail(caveId);
  const cave = queryClient.getQueryData(queryKey);
  const entranceIds = new Set(
    (cave?.entrances ?? []).map(entrance => String(entrance.id ?? entrance))
  );
  // Read the previous display target before refetching the document. Unlinking
  // a single-entrance cave clears attachedTo, even if its page was never opened.
  documentIds.forEach(id => {
    const target = queryClient.getQueryData(
      documentKeys.detail(id)
    )?.attachedTo;
    if (target?.type === 'entrance') entranceIds.add(String(target.id));
  });
  // A new link has no previous target. The cached entrance can identify its
  // cave even when the cave detail is absent.
  if (!cave?.entrances) {
    const cachedEntrances = queryClient.getQueriesData({
      queryKey: entranceKeys.all,
      predicate: isEntranceDetailQuery
    });
    cachedEntrances.forEach(([key, entrance]) => {
      if (String(entrance?.cave?.id) === String(caveId)) {
        entranceIds.add(key[2]);
      }
    });
  }
  return Promise.all([
    queryClient.invalidateQueries({ queryKey }),
    ...documentIds.map(id =>
      queryClient.invalidateQueries({ queryKey: documentKeys.detail(id) })
    ),
    ...Array.from(entranceIds, id =>
      queryClient.invalidateQueries({ queryKey: entranceKeys.detail(id) })
    )
  ]);
};

export const useLinkDocumentsToCave = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ caveId, documents }) =>
      associateAll(documents, document =>
        associateDocumentToCaveUrl(caveId, document.id)
      ),
    onSettled: (_data, _error, { caveId, documents }) =>
      invalidateCaveDocuments(
        queryClient,
        caveId,
        documents.map(document => document.id)
      )
  });
};

export const useUnlinkDocumentToCave = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ caveId, documentId }) =>
      apiDelete(associateDocumentToCaveUrl(caveId, documentId)),
    onSuccess: (_data, { caveId, documentId }) =>
      invalidateCaveDocuments(queryClient, caveId, [documentId])
  });
};
