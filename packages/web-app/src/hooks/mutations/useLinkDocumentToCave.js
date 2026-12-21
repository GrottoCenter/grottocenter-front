import { useMutation, useQueryClient } from '@tanstack/react-query';
import associateAll from '@/api/associateAll';
import { apiDelete } from '@/api/client';
import { caveKeys, documentKeys, entranceKeys } from '@/api/queryKeys';
import { associateDocumentToCaveUrl } from '@/conf/apiRoutes';

const invalidateCaveDocuments = (queryClient, caveId, documentIds) => {
  const queryKey = caveKeys.detail(caveId);
  const cave = queryClient.getQueryData(queryKey);
  return Promise.all([
    queryClient.invalidateQueries({ queryKey }),
    ...documentIds.map(id =>
      queryClient.invalidateQueries({ queryKey: documentKeys.detail(id) })
    ),
    // Entrance responses include documents inherited from their cave.
    ...(cave?.entrances ?? []).map(entrance =>
      queryClient.invalidateQueries({
        queryKey: entranceKeys.detail(entrance.id ?? entrance)
      })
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
