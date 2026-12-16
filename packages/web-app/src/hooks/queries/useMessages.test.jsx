import { renderHook, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { apiGetWithRange } from '@/api/client';
import { createTestQueryClient } from '@/test/renderWithProviders';
import { useConversationForRecipient } from './useMessages';

vi.mock('@/api/client', () => ({ apiGetWithRange: vi.fn() }));

const renderLookup = () => {
  const queryClient = createTestQueryClient();
  return renderHook(
    () => useConversationForRecipient('42', { enabled: true }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      )
    }
  );
};

const mockFullPages = ({ repeatPage }) => {
  apiGetWithRange.mockImplementation(async url => {
    const skip = Number(
      new URL(url, 'http://localhost').searchParams.get('skip')
    );
    const start = repeatPage ? 0 : skip;
    return {
      data: {
        conversations: Array.from({ length: 50 }, (_, index) => ({
          id: start + index + 1,
          otherParticipant: { id: 5 }
        }))
      },
      contentRange: null
    };
  });
};

beforeEach(() => vi.resetAllMocks());

it.each([
  ['when the API repeats a page', true, 4],
  ['at the page limit even if the API keeps returning new rows', false, 40]
])(
  'ends the active and archived lookups %s',
  async (_label, repeatPage, calls) => {
    mockFullPages({ repeatPage });
    const { result } = renderLookup();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(apiGetWithRange).toHaveBeenCalledTimes(calls);
  }
);
