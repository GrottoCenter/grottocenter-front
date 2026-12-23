import { documentKeys, pointKeys } from '@/api/queryKeys';

// The point embeds the documents, while searches and drawings show their count.
export const invalidatePointDocuments = (
  queryClient,
  pointId,
  documentIds = []
) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: pointKeys.detail(pointId) }),
    queryClient.invalidateQueries({ queryKey: pointKeys.drawings }),
    queryClient.invalidateQueries({ queryKey: pointKeys.lists }),
    ...documentIds.map(id =>
      queryClient.invalidateQueries({ queryKey: documentKeys.detail(id) })
    )
  ]);
