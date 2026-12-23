import { useMutation, useQueryClient } from '@tanstack/react-query';
import { completeEntityDeletion } from '@/utils/entityDeletionCache';

import { deleteDocumentUrl } from '../../conf/apiRoutes';
import { apiDelete } from '../../api/client';
import { documentKeys } from '../../api/queryKeys';

// The merge endpoint currently returns this conflict without an error code.
const PENDING_ATTACHMENTS_MESSAGE =
  'Cannot merge a document with pending attachments. Review the attachments first.';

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
        if (
          isPermanent &&
          entityId != null &&
          error.status === 409 &&
          !error.body?.code &&
          error.body?.message === PENDING_ATTACHMENTS_MESSAGE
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
