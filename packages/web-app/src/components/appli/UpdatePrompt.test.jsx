import { useEffect, useState } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { SnackbarProvider } from 'notistack';
import AppSnackbar from '@/components/common/AppSnackbar';
import UpdatePrompt, { UpdatePromptProvider } from './UpdatePrompt';

const registerOptions = vi.fn();
const reloadPage = vi.fn();
let hasUpdate;
let registration;
let serviceWorker;

const useMockRegisterSW = options => {
  const [needRefresh, setNeedRefresh] = useState(hasUpdate);
  const [initialOptions] = useState(options);
  useEffect(() => {
    registerOptions(initialOptions);
    initialOptions.onRegisteredSW('sw.js', registration);
  }, [initialOptions]);

  return { needRefresh: [needRefresh, setNeedRefresh] };
};

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: options => useMockRegisterSW(options)
}));

const messages = {
  'A new version is available': 'A new version is available',
  'Updating…': 'Updating…',
  'Update delayed': 'Update delayed',
  'Update failed': 'Update failed',
  'New version ready': 'New version ready',
  Reload: 'Reload',
  'Try again': 'Try again',
  Later: 'Later'
};

const renderUpdatePrompt = () =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <UpdatePromptProvider reloadPage={reloadPage}>
        <SnackbarProvider Components={{ info: AppSnackbar }}>
          <UpdatePrompt />
        </SnackbarProvider>
      </UpdatePromptProvider>
    </IntlProvider>
  );

const changeController = controller =>
  act(() => {
    serviceWorker.controller = controller;
    serviceWorker.dispatchEvent(new Event('controllerchange'));
  });

describe('UpdatePrompt', () => {
  beforeEach(() => {
    hasUpdate = true;
    registration = { waiting: { postMessage: vi.fn() }, update: vi.fn() };
    serviceWorker = Object.assign(new EventTarget(), { controller: {} });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: serviceWorker
    });
    reloadPage.mockClear();
    registerOptions.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });

  it('ignores first installation and shows no prompt when no update is available', () => {
    hasUpdate = false;
    serviceWorker.controller = null;
    renderUpdatePrompt();
    changeController({});

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('shows progress in place and activates and reloads only once', () => {
    renderUpdatePrompt();
    const status = screen.getByRole('status');
    const updateButton = within(status).getByRole('button', { name: 'Reload' });
    const laterButton = within(status).getByRole('button', { name: 'Later' });
    expect(status).toHaveTextContent('A new version is available');

    const { waiting } = registration;
    // Another click can arrive before React commits the disabled state.
    waiting.postMessage.mockImplementationOnce(() => updateButton.click());
    fireEvent.click(updateButton);

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Updating…');
    expect(
      within(status).getByRole('progressbar', { hidden: true })
    ).toBeVisible();
    expect(updateButton).toBeDisabled();
    expect(laterButton).not.toBeInTheDocument();
    expect(waiting.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: 'SKIP_WAITING'
    });
    expect(reloadPage).not.toHaveBeenCalled();

    // Vite PWA can ask to reload on the same controllerchange.
    registerOptions.mock.lastCall[0].onNeedReload();
    expect(reloadPage).not.toHaveBeenCalled();
    changeController(waiting);
    changeController({});
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('allows a retry after the activation message fails', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    registration.waiting.postMessage.mockImplementationOnce(() => {
      throw new Error('Worker replaced');
    });
    renderUpdatePrompt();

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(screen.getByRole('status')).toHaveTextContent('Update failed');

    const replacement = { postMessage: vi.fn() };
    registration.waiting = replacement;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(replacement.postMessage).toHaveBeenCalledExactlyOnceWith({
      type: 'SKIP_WAITING'
    });
    changeController(replacement);
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('reports an unavailable update instead of starting an indefinite wait', () => {
    registration.waiting = null;
    renderUpdatePrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));

    expect(screen.getByRole('status')).toHaveTextContent('Update failed');
    expect(
      within(screen.getByRole('status')).queryByRole('progressbar', {
        hidden: true
      })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Later' })).toBeEnabled();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('allows a retry after a long wait and asks before reloading if activation arrives late', () => {
    vi.useFakeTimers();
    renderUpdatePrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    act(() => vi.advanceTimersByTime(15_000));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Update delayed');
    expect(
      within(status).getByRole('button', { name: 'Try again' })
    ).toBeEnabled();

    changeController(registration.waiting);
    expect(status).toHaveTextContent('New version ready');
    expect(reloadPage).not.toHaveBeenCalled();
    fireEvent.click(within(status).getByRole('button', { name: 'Reload' }));
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('offers a manual reload when another tab activates after choosing Later', async () => {
    renderUpdatePrompt();
    const dismissedStatus = screen.getByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    changeController(registration.waiting);

    await waitFor(() => {
      const status = screen.getByRole('status');
      expect(status).not.toBe(dismissedStatus);
      expect(status).toHaveTextContent('New version ready');
    });
    const reloadButton = screen.getByRole('button', { name: 'Reload' });
    expect(reloadPage).not.toHaveBeenCalled();
    expect(registration.waiting.postMessage).not.toHaveBeenCalled();
    fireEvent.click(reloadButton);
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });
});
