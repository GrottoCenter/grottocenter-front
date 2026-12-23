import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTopoPoc } from '@/pages/TopoPoc/context';

import { apiPost, apiPut, apiPatch, apiDelete } from '@/api/client';
import associateAll from '@/api/associateAll';
import {
  documentKeys,
  pointKeys,
  entranceKeys,
  caveKeys,
  massifKeys,
  quicksearchKeys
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

const usePointMutation = mutationFn => {
  const queryClient = useQueryClient();
  const poc = useTopoPoc();
  return useMutation({
    mutationFn,
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    onError: (error, body) => {
      if (poc || error.status !== 400 || !(body.entranceId || body.networkId))
        return undefined;
      const keys = [quicksearchKeys.all, pointKeys.drawings];
      if (body.entranceId) keys.push(entranceKeys.detail(body.entranceId));
      if (body.networkId) keys.push(caveKeys.detail(body.networkId));
      return Promise.all(
        keys.map(queryKey => queryClient.invalidateQueries({ queryKey }))
      );
    },
    onSuccess: () => {
      if (!poc) invalidateAll('points', { discardData: true });
      return queryClient.invalidateQueries({ queryKey: pointKeys.all });
    }
  });
};

const drawingCountKeys = [
  documentKeys.all,
  entranceKeys.all,
  caveKeys.all,
  massifKeys.all
];
const refreshDrawingCounts = client =>
  Promise.all(
    drawingCountKeys.map(queryKey => client.invalidateQueries({ queryKey }))
  );

export const useCreatePoint = () => {
  const client = useQueryClient();
  const poc = useTopoPoc();
  return usePointMutation(async body => {
    if (poc) return poc.create(body);
    const point = await apiPost(pointsUrl, body);
    if (body.initialPosition) await refreshDrawingCounts(client);
    return point;
  });
};

export const useFilePosition = () => {
  const client = useQueryClient();
  const poc = useTopoPoc();
  return useMutation({
    mutationFn: ({ operation, pointId, fileId, position }) => {
      const url = pointFilePositionUrl(pointId, fileId);
      if (operation === 'remove')
        return poc ? poc.position(pointId) : apiDelete(`${url}?pageNumber=1`);
      if (!position || !['place', 'move'].includes(operation))
        throw new Error('Invalid drawing position operation');
      return poc
        ? poc.position(pointId, position)
        : apiPut(url, { pageNumber: 1, ...position });
    },
    meta: { errorPresentation: 'inline' },
    onSuccess: (_data, { fileId, pointId }) =>
      Promise.all([
        // A move can reveal concurrent edits when the drawing is reloaded.
        refreshDrawingCounts(client),
        client.invalidateQueries({ queryKey: pointKeys.drawing(fileId) }),
        client.invalidateQueries({ queryKey: pointKeys.detail(pointId) })
      ])
  });
};

export const useUpdatePoint = () => {
  const poc = useTopoPoc();
  const client = useQueryClient();
  return usePointMutation(async ({ id, ...body }) => {
    if (poc) return poc.update(id, body);
    const point = await apiPatch(pointUrl(id), body);
    if ('underground' in body || 'entranceId' in body || 'networkId' in body)
      await refreshDrawingCounts(client);
    return point;
  });
};

export const useAssociatePoint = () => {
  const client = useQueryClient();
  return usePointMutation(async ({ pointId, ...target }) => {
    try {
      const point = await apiPatch(pointUrl(pointId), {
        ...target,
        onlyIfDetached: true
      });
      await refreshDrawingCounts(client);
      return point;
    } catch (error) {
      if (error.status !== 409) throw error;
      await client.invalidateQueries({ queryKey: pointKeys.all });
      throw Object.assign(error, {
        code: 'points.linkUnavailable',
        body: { ...error.body, code: 'points.linkUnavailable' }
      });
    }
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
      await completeEntityDeletion(
        queryClient,
        pointKeys,
        data,
        variables,
        drawingCountKeys
      );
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
      await completeEntityRestoration(
        queryClient,
        pointKeys,
        data,
        variables,
        drawingCountKeys
      );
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
  const poc = useTopoPoc();
  return useMutation({
    meta: { errorPresentation },
    mutationFn: ({ pointId, documents }) =>
      poc
        ? poc.link(pointId, documents)
        : associateAll(documents, document =>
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
  const poc = useTopoPoc();
  return useMutation({
    mutationFn: ({ pointId, documentId }) =>
      poc
        ? poc.unlink(pointId, documentId)
        : apiDelete(pointDocumentUrl(pointId, documentId)),
    onSuccess: (_data, { pointId, documentId }) =>
      invalidateDocuments(queryClient, pointId, [documentId])
  });
};
