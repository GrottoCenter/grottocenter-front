import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiPost, apiPatch, apiDelete } from '@/api/client';
import associateAll from '@/api/associateAll';
import { documentKeys, pointKeys } from '@/api/queryKeys';
import {
  pointsUrl,
  pointUrl,
  deletePointUrl,
  restorePointUrl,
  pointDocumentUrl
} from '@/conf/apiRoutes';
import {
  completeEntityDeletion,
  completeEntityRestoration
} from '@/utils/entityDeletionCache';
import { invalidateAll } from '@/utils/mapTileCache';

const usePointMutation = mutationFn => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    onSuccess: () => {
      invalidateAll('points', { discardData: true });
      return queryClient.invalidateQueries({ queryKey: pointKeys.all });
    }
  });
};

export const useCreatePoint = () =>
  usePointMutation(body => apiPost(pointsUrl, body));

export const useUpdatePoint = () =>
  usePointMutation(({ id, ...body }) => apiPatch(pointUrl(id), body));

const invalidatePointLists = queryClient =>
  queryClient.invalidateQueries({
    queryKey: pointKeys.all,
    predicate: query => query.queryKey[1] !== 'detail'
  });

export const useDeletePoint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, entityId, isPermanent }) =>
      apiDelete(deletePointUrl(id, { entityId, isPermanent })),
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    onSuccess: async (data, { id, entityId, isPermanent }) => {
      await completeEntityDeletion(
        queryClient,
        pointKeys,
        data,
        { id, isPermanent, entityId: data?.redirectTo },
        [documentKeys.all]
      );
      invalidateAll('points', { discardData: true });
      await Promise.all([
        invalidatePointLists(queryClient),
        isPermanent && entityId != null
          ? queryClient.invalidateQueries({
              queryKey: pointKeys.detail(entityId)
            })
          : undefined
      ]);
    }
  });
};

export const useRestorePoint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }) => apiPost(restorePointUrl(id)),
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    onSuccess: async (data, variables) => {
      await completeEntityRestoration(queryClient, pointKeys, data, variables, [
        documentKeys.all
      ]);
      invalidateAll('points', { discardData: true });
      return invalidatePointLists(queryClient);
    }
  });
};

const invalidateDocuments = (queryClient, pointId, documentIds) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: pointKeys.detail(pointId) }),
    queryClient.invalidateQueries({
      queryKey: [...pointKeys.detail(pointId), 'documents']
    }),
    ...documentIds.map(id =>
      queryClient.invalidateQueries({ queryKey: documentKeys.detail(id) })
    )
  ]);

export const useLinkDocumentsToPoint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pointId, documents }) =>
      associateAll(documents, document =>
        pointDocumentUrl(pointId, document.id)
      ),
    onSettled: (_data, _error, { pointId, documents }) =>
      invalidateDocuments(
        queryClient,
        pointId,
        documents.map(d => d.id)
      )
  });
};

export const useUnlinkDocumentFromPoint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pointId, documentId }) =>
      apiDelete(pointDocumentUrl(pointId, documentId)),
    onSuccess: (_data, { pointId, documentId }) =>
      invalidateDocuments(queryClient, pointId, [documentId])
  });
};
