import { fireEvent, screen } from '@testing-library/react';
import messages from '@/../public/lang/en.json';
import { useOnlineStatus, usePerson } from '@/hooks';
import { renderWithProviders } from '@/test/renderWithProviders';
import CavingPracticePage from './index';

vi.mock('@/hooks', async importOriginal => ({
  ...(await importOriginal()),
  useOnlineStatus: vi.fn(),
  usePerson: vi.fn(),
  useRefetchOnReconnect: vi.fn(),
  useUserProperties: () => ({ id: 2 })
}));

vi.mock('@/components/appli/CavingPractice', () => ({
  default: () => <div>Practice content</div>
}));

it('keeps cached practice visible during a paused background fetch', () => {
  useOnlineStatus.mockReturnValue(false);
  usePerson.mockReturnValue({ data: { id: 2 }, isPaused: true });

  renderWithProviders(<CavingPracticePage />, { messages });

  expect(screen.getByText('Practice content')).toBeVisible();
  expect(screen.queryByTestId('fetch-error-state')).toBeNull();
});

it('shows the shared offline notice for an uncached profile', () => {
  useOnlineStatus.mockReturnValue(false);
  usePerson.mockReturnValue({ isPaused: true, refetch: vi.fn() });

  renderWithProviders(<CavingPracticePage />, { messages });

  expect(screen.getByTestId('fetch-error-state')).toHaveTextContent(
    messages.offlineContentUnavailable
  );
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});

it('can retry a failed profile fetch when online', () => {
  const refetch = vi.fn();
  useOnlineStatus.mockReturnValue(true);
  usePerson.mockReturnValue({ error: new Error('Failure'), refetch });

  renderWithProviders(<CavingPracticePage />, { messages });

  expect(screen.getByTestId('fetch-error-state')).toHaveTextContent(
    messages.genericError
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledTimes(1);
});
