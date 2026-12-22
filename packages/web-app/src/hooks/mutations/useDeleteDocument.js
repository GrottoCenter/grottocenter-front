import { useMutation, useQueryClient } from '@tanstack/react-query';
import { completeEntityDeletion } from '@/utils/entityDeletionCache';

import { deleteDocumentUrl } from '../../conf/apiRoutes';
import { apiDelete } from '../../api/client';
import { documentKeys } from '../../api/queryKeys';

export const useDeleteDocument = () => {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { errorPresentation: 'inline' },
    networkMode: 'always',
    mutationFn: async ({ id, entityId, isPermanent }) => {
      try {
        return await apiDelete(
          deleteDocumentUrl(id, { entityId, isPermanent })
        );
      } catch (error) {
        // The document merge endpoint uses 409 for unvalidated attachments in the pending edit.
        if (
          isPermanent &&
          entityId != null &&
          error.status === 409 &&
          !error.body?.code
        ) {
          error.code = 'documentMerge.pendingAttachments';
        }
        throw error;
      }
    },
    onSuccess: (data, variables) =>
      completeEntityDeletion(queryClient, documentKeys, data, variables)
  });
};

export default useDeleteDocument;
