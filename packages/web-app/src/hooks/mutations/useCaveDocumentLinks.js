import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiDelete } from '@/api/client';
import { caveKeys, documentKeys, entranceKeys } from '@/api/queryKeys';
import { associateDocumentToCaveUrl } from '@/conf/apiRoutes';
import { associateAll } from './associateAll';

export const useCaveDocumentLinks = cave => {
  const client = useQueryClient();
  const url = id => associateDocumentToCaveUrl(cave.id, id);
  const refresh = documentIds =>
    Promise.all([
      client.invalidateQueries({ queryKey: caveKeys.detail(cave.id) }),
      ...documentIds.map(id =>
        client.invalidateQueries({ queryKey: documentKeys.detail(id) })
      ),
      // The entrance response also contains the documents inherited from its cave.
      ...(cave.entrances ?? []).map(entrance =>
        client.invalidateQueries({
          queryKey: entranceKeys.detail(entrance.id ?? entrance)
        })
      )
    ]);
  const link = useMutation({
    mutationFn: documents =>
      associateAll(documents, document => url(document.id)),
    onSettled: (_data, _error, documents) =>
      refresh(documents.map(document => document.id))
  });
  const unlink = useMutation({
    mutationFn: document => apiDelete(url(document.id)),
    onSuccess: (_data, document) => refresh([document.id])
  });
  return { link, unlink };
};
