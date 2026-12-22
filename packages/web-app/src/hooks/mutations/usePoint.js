import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from '@/api/client';
import associateAll from '@/api/associateAll';
import {
  documentKeys,
  pointKeys,
  entranceKeys,
  caveKeys,
  massifKeys
} from '@/api/queryKeys';
import {
  pointsUrl,
  pointFilePositionUrl,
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
import { isDetachedPoint } from '@/utils/points';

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

const refreshDrawingCounts = client =>
  Promise.all(
    [documentKeys.all, entranceKeys.all, caveKeys.all, massifKeys.all].map(
      queryKey => client.invalidateQueries({ queryKey })
    )
  );

export const useCreatePoint = () => {
  const client = useQueryClient();
  return usePointMutation(async body => {
    const point = await apiPost(pointsUrl, body);
    if (body.initialPosition) await refreshDrawingCounts(client);
    return point;
  });
};

export const useFilePosition = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ pointId, fileId, position }) => {
      const url = pointFilePositionUrl(pointId, fileId);
      return position
        ? apiPut(url, { pageNumber: 1, ...position })
        : apiDelete(`${url}?pageNumber=1`);
    },
    meta: { errorPresentation: 'inline' },
    onSuccess: (_data, { fileId, pointId }) =>
      Promise.all([
        refreshDrawingCounts(client),
        client.invalidateQueries({ queryKey: pointKeys.drawing(fileId) }),
        client.invalidateQueries({ queryKey: pointKeys.detail(pointId) })
      ])
  });
};

export const useUpdatePoint = () =>
  usePointMutation(({ id, ...body }) => apiPatch(pointUrl(id), body));

export const useAssociatePointWithCave = () => {
  const queryClient = useQueryClient();
  return usePointMutation(async ({ pointId, caveId }) => {
    // PATCH can move a point. Recheck the live record, bypassing cached search
    // results, until the API supports a conditional association.
    const point = await apiGet(pointUrl(pointId));
    if (point.id !== pointId || !isDetachedPoint(point)) {
      await queryClient.invalidateQueries({ queryKey: pointKeys.all });
      throw Object.assign(new Error('Point unavailable'), {
        code: 'points.linkUnavailable'
      });
    }
    return apiPatch(pointUrl(pointId), { caveId });
  });
};

const invalidatePointLists = queryClient =>
  queryClient.invalidateQueries({
    queryKey: pointKeys.all,
    predicate: query => query.queryKey[1] !== 'detail'
  });

export const useDeletePoint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isPermanent = false }) =>
      apiDelete(deletePointUrl(id, isPermanent)),
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    onSuccess: async (data, variables) => {
      await completeEntityDeletion(queryClient, pointKeys, data, variables, [
        documentKeys.all
      ]);
      invalidateAll('points', { discardData: true });
      return invalidatePointLists(queryClient);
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
    queryClient.invalidateQueries({ queryKey: pointKeys.drawings }),
    ...documentIds.map(id =>
      queryClient.invalidateQueries({ queryKey: documentKeys.detail(id) })
    )
  ]);

export const useLinkDocumentsToPoint = ({ errorPresentation } = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorPresentation },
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
