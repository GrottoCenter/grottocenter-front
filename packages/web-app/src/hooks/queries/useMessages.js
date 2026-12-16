import { useQuery } from '@tanstack/react-query';

import {
  countUnreadMessagesUrl,
  getArchivedConversationsUrl,
  getConversationsUrl,
  getConversationMessagesUrl
} from '../../conf/apiRoutes';
import { apiGet, apiGetWithRange } from '../../api/client';
import { messageKeys } from '../../api/queryKeys';
import { STALE } from '../../conf/queryClient';
import { getTotalCount, makeUrl } from '../../actions/utils';

const selectPaginated =
  pluckKey =>
  ({ data, contentRange }) => ({
    items: data?.[pluckKey] ?? [],
    totalCount: getTotalCount(data?.[pluckKey]?.length ?? 0, contentRange)
  });

const selectConversations = selectPaginated('conversations');
const paginateMessages = selectPaginated('messages');
const selectMessages = response => ({
  ...paginateMessages(response),
  otherParticipant: response.data?.otherParticipant
});

// Scan at most 1,000 rows per list. Beyond that the composer may open as a
// draft, and the API can still find the existing conversation when we send.
const MAX_RECIPIENT_LOOKUP_PAGES = 20;

const getConversationsPage = (isArchived, limit, skip, signal) =>
  apiGetWithRange(
    makeUrl(isArchived ? getArchivedConversationsUrl : getConversationsUrl, {
      limit,
      skip
    }),
    { signal }
  );

/**
 * Paginated conversation list. The two tabs (active / archived) hit different
 * endpoints; each pagination cursor caches under its own queryKey so switching
 * tabs is instant when the previous page is still fresh.
 */
export const useConversations = ({
  isArchived = false,
  page = 1,
  pageSize
} = {}) =>
  useQuery({
    queryKey: messageKeys.conversations({ isArchived, page, pageSize }),
    queryFn: ({ signal }) =>
      getConversationsPage(isArchived, pageSize, (page - 1) * pageSize, signal),
    select: selectConversations,
    staleTime: STALE.VOLATILE
  });

const findConversationId = async (recipientId, isArchived, signal) => {
  // The listings have no recipient filter and the API caps pages at 50.
  const limit = 50;
  const seenConversationIds = new Set();
  let skip = 0;
  for (let page = 0; page < MAX_RECIPIENT_LOOKUP_PAGES; page += 1) {
    signal.throwIfAborted();
    // Each response determines whether another page is needed.
    // eslint-disable-next-line no-await-in-loop
    const response = await getConversationsPage(
      isArchived,
      limit,
      skip,
      signal
    );
    const { items, totalCount } = selectConversations(response);
    const match = items.find(
      conversation => String(conversation.otherParticipant?.id) === recipientId
    );
    if (match) return String(match.id);
    skip += items.length;
    if (items.length < limit || (response.contentRange && skip >= totalCount)) {
      return null;
    }
    // A server or proxy that ignores the offset can repeat a full page.
    if (items.every(({ id }) => seenConversationIds.has(id))) return null;
    items.forEach(({ id }) => seenConversationIds.add(id));
  }
  return null;
};

export const useConversationForRecipient = (recipientId, { enabled }) =>
  useQuery({
    queryKey: messageKeys.conversationForRecipient(recipientId),
    queryFn: async ({ signal }) => {
      const results = await Promise.allSettled([
        findConversationId(recipientId, false, signal),
        findConversationId(recipientId, true, signal)
      ]);
      const match = results.find(
        result => result.status === 'fulfilled' && result.value
      );
      if (match) return match.value;
      const failure = results.find(result => result.status === 'rejected');
      if (failure) throw failure.reason;
      return null;
    },
    enabled,
    staleTime: STALE.VOLATILE,
    retry: false,
    meta: { skipErrorNotification: true }
  });

/**
 * One page of a conversation's messages. The legacy reducer accumulated older
 * messages as the user scrolled up (skip grew) — RQ keeps each page cached
 * independently, and the consumer flattens them via useQueries or by keeping
 * the accumulated array in local state. The current consumer uses local
 * state to accumulate, so this hook just exposes one skip at a time.
 */
export const useConversationMessages = (
  conversationId,
  { skip = 0, pageSize } = {}
) =>
  useQuery({
    queryKey: messageKeys.messages(conversationId, { skip, pageSize }),
    queryFn: () =>
      apiGetWithRange(
        makeUrl(getConversationMessagesUrl(conversationId), {
          limit: pageSize,
          skip
        })
      ),
    enabled: Boolean(conversationId),
    select: selectMessages,
    staleTime: STALE.VOLATILE
  });

/**
 * Unread message badge counter. Volatile: a stale badge silently masks new
 * messages, which is the one thing the badge exists to reveal.
 */
export const useUnreadMessageCount = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: messageKeys.unreadCount(),
    queryFn: async () => {
      const data = await apiGet(countUnreadMessagesUrl);
      return {
        active: data?.active ?? 0,
        archived: data?.archived ?? 0
      };
    },
    enabled,
    staleTime: STALE.VOLATILE
  });
