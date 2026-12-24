import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  QueryClient,
  QueryClientProvider,
  useMutation
} from '@tanstack/react-query';
import { IntlProvider } from 'react-intl';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import {
  useDeleteGuideline,
  useGuideline,
  useNotification,
  usePatchGuideline,
  usePermissions,
  useRestoreGuideline
} from '@/hooks';
import GuidelinePage from './index';

const notificationState = vi.hoisted(() => ({ onSuccess: vi.fn() }));

vi.mock('@/hooks/useNotification', () => ({
  useNotification: () => ({ onSuccess: notificationState.onSuccess })
}));

vi.mock('@/hooks', () => ({
  useDebounce: value => value,
  useDeleteGuideline: vi.fn(),
  useGuideline: vi.fn(),
  useNotification: vi.fn(),
  useOnlineStatus: () => true,
  usePatchGuideline: vi.fn(),
  usePermissions: vi.fn(),
  useQuickSearch: () => ({
    data: { results: [] },
    error: null,
    isFetching: false
  }),
  useRestoreGuideline: vi.fn()
}));
vi.mock('@/components/common/CustomIcon', () => ({
  default: () => <span data-testid="custom-icon" />
}));
vi.mock('@/components/common/Layouts/PageContainer', () => ({
  default: ({ children }) => <main>{children}</main>
}));
vi.mock('@/components/common/Layouts/PageHeader', () => ({
  default: ({ title, actions }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  )
}));
vi.mock('@/components/common/Layouts/ResponsiveActions', () => ({
  default: ({ items, loading }) => (
    <div data-testid="responsive-actions" data-loading={String(loading)}>
      {items
        .filter(item => !item.hidden)
        .map(item =>
          item.href ? (
            <a key={item.key} href={item.href}>
              {item.label}
            </a>
          ) : (
            <button key={item.key} type="button" onClick={item.onClick}>
              {item.label}
            </button>
          )
        )}
    </div>
  )
}));
vi.mock('@/components/common/Layouts/SectionStack', () => ({
  default: ({ children }) => <div>{children}</div>
}));
vi.mock('@/components/common/Layouts/Fixed/ScrollableContent', () => ({
  default: ({ title, content, dense }) => (
    <section data-dense={String(dense)}>
      <h2>{title}</h2>
      {content}
    </section>
  )
}));
vi.mock('@/components/common/FetchErrorState', () => ({
  default: () => <div role="alert">Unable to load guideline</div>
}));

const messages = {
  'guidelines.description': 'Instructions',
  'Applies to': 'Applies to',
  Country: 'Country',
  Region: 'Region',
  Massif: 'Massif',
  Created: 'Created',
  Updated: 'Modified',
  'author.by': '{verb} by',
  Language: 'Language',
  Guideline: 'Guideline',
  Edit: 'Edit',
  History: 'History',
  Restore: 'Restore',
  'Permanently delete': 'Permanently delete',
  Deleted: 'Deleted',
  Posted: 'Posted',
  Delete: 'Delete',
  Cancel: 'Cancel',
  close: 'Close',
  'Loading ...': 'Loading',
  'deleted-card-intro-message': 'This {entityFmt} has been deleted',
  'delete-confirmation-dialog': 'Delete this {entityFmt}?',
  'delete-permanent-confirmation-dialog':
    'Permanently delete this {entityFmt}?',
  'delete-confirmation-soft-effect':
    'This item will be marked as deleted. It can be restored.',
  'delete-confirmation-permanent-effect': 'This action is irreversible.',
  'delete-confirmation-merge-optional-label': 'Merge — optional',
  unlink: 'unlink',
  Unlink: 'Unlink',
  No: 'No',
  'Are you sure you want to unlink {name}?': 'Unlink {name}?',
  'An error occurred while saving.': 'An error occurred while saving.'
};

const guideline = {
  id: 42,
  title: 'Access restrictions',
  description: 'First line\nSecond line',
  language: { id: 'eng', refName: 'English' },
  countries: [{ id: 'FR', name: 'France' }],
  regions: [{ id: 'FR-01', name: 'Ain', countryId: 'FR' }],
  massifs: [{ id: 7, name: 'Vercors' }],
  author: { id: 3, nickname: 'Paul' },
  reviewer: { id: 4, nickname: 'Jane' },
  dateInscription: '2026-05-12T09:30:00.000Z',
  dateReviewed: '2026-08-10T09:30:00.000Z',
  isDeleted: false
};

const setGuidelineResult = data => {
  useGuideline.mockReturnValue({
    data,
    error: null,
    isPending: false,
    fetchStatus: 'idle',
    refetch: vi.fn()
  });
};

const renderPage = (initialEntry = '/ui/guidelines/42', options = {}) =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <IntlProvider locale="en" messages={messages}>
        <Routes>
          <Route
            path="/ui/guidelines/:guidelineId"
            element={<GuidelinePage />}
          />
          <Route path="/ui/guidelines" element={<div>Guidelines list</div>} />
        </Routes>
      </IntlProvider>
    </MemoryRouter>,
    options
  );

beforeEach(() => {
  vi.clearAllMocks();
  usePermissions.mockReturnValue({ isAuth: false, isModerator: false });
  useNotification.mockReturnValue({ onError: vi.fn() });
  usePatchGuideline.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false
  });
  useDeleteGuideline.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    reset: vi.fn()
  });
  useRestoreGuideline.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false
  });
});

it('shows the full instructions, contributors and geographical scope', () => {
  setGuidelineResult(guideline);
  renderPage();

  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Access restrictions'
  );
  expect(screen.getByText(/First line/)).toHaveStyle({
    whiteSpace: 'pre-wrap'
  });
  expect(
    screen.getByRole('heading', { name: 'Instructions' }).closest('section')
  ).toHaveAttribute('data-dense', 'true');
  expect(
    screen.getByRole('heading', { name: 'Applies to' }).closest('section')
  ).toHaveAttribute('data-dense', 'true');
  expect(screen.getByRole('link', { name: /France/ })).toHaveAttribute(
    'href',
    '/ui/countries/FR'
  );
  expect(screen.getByRole('link', { name: /Ain/ })).toHaveAttribute(
    'href',
    '/ui/countries/FR/regions/FR-01'
  );
  expect(screen.getByRole('link', { name: /Vercors/ })).toHaveAttribute(
    'href',
    '/ui/massifs/7'
  );
  expect(screen.getByRole('link', { name: 'Paul' })).toHaveAttribute(
    'href',
    '/ui/persons/3'
  );
  expect(screen.getByRole('link', { name: 'Jane' })).toHaveAttribute(
    'href',
    '/ui/persons/4'
  );
  expect(screen.getByTestId('guideline-metadata')).toHaveTextContent(
    /Created by Paul .* · Modified by Jane .* · Language : English/
  );
  expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute(
    'href',
    expect.stringContaining('/ui/guidelines/42/snapshots')
  );
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('banner')).queryByRole('button', {
      name: 'Delete'
    })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /unlink/ })).toBeNull();
});

it.each([true, false])(
  'previews a guideline without changing the page title or allowing edits (deleted: %s)',
  isDeleted => {
    usePermissions.mockReturnValue({ isAuth: true, isAdmin: true });
    const originalTitle = document.title;
    setGuidelineResult({ ...guideline, isDeleted });
    render(
      <MemoryRouter initialEntries={['/ui/deleted-entities?type=guidelines']}>
        <IntlProvider locale="en" messages={messages}>
          <GuidelinePage id={42} isPreview />
        </IntlProvider>
      </MemoryRouter>
    );
    expect(document.title).toBe(originalTitle);
    expect(useGuideline).toHaveBeenCalledWith(42);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      guideline.title
    );
    expect(screen.getByText(/First line/)).toBeVisible();
    expect(screen.getByRole('link', { name: /Vercors/ })).toHaveAttribute(
      'href',
      '/ui/massifs/7'
    );
    expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Permanently delete' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: /unlink/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'History' })).toBeNull();
  }
);

it('allows an authenticated user to unlink the last scope', async () => {
  const user = userEvent.setup();
  const patchGuideline = vi.fn().mockResolvedValue(undefined);
  usePermissions.mockReturnValue({ isAuth: true, isModerator: false });
  usePatchGuideline.mockReturnValue({
    mutateAsync: patchGuideline,
    isPending: false
  });
  setGuidelineResult({
    ...guideline,
    countries: [],
    regions: [],
    massifs: [{ id: 7, name: 'Vercors' }]
  });
  renderPage();

  await user.click(screen.getByRole('button', { name: 'unlink Vercors' }));
  const dialog = screen.getByRole('dialog', { name: 'Unlink' });
  expect(within(dialog).getByText('Unlink Vercors?')).toBeVisible();
  await user.click(within(dialog).getByRole('button', { name: 'Unlink' }));

  expect(patchGuideline).toHaveBeenCalledWith({
    id: 42,
    countries: [],
    regions: [],
    massifs: []
  });
});

it('keeps a deleted guideline available for moderators to restore', async () => {
  const user = userEvent.setup();
  const deletedGuideline = { ...guideline, isDeleted: true };
  const deleteGuideline = vi.fn().mockImplementation(async () => {
    setGuidelineResult(deletedGuideline);
  });
  const restoreGuideline = vi.fn().mockResolvedValue(undefined);
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: true,
    isAdmin: false
  });
  useDeleteGuideline.mockReturnValue({
    mutateAsync: deleteGuideline,
    isPending: false,
    reset: vi.fn()
  });
  useRestoreGuideline.mockReturnValue({
    mutateAsync: restoreGuideline,
    isPending: false
  });
  setGuidelineResult(guideline);
  renderPage();

  expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
    'href',
    '/ui/guidelines/42/edit'
  );
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  expect(screen.getByText('Delete this Guideline?')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Delete' }));

  expect(deleteGuideline).toHaveBeenCalledWith({
    id: '42',
    isPermanent: false
  });
  expect(
    await screen.findByText('This Guideline has been deleted')
  ).toBeVisible();
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  );
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('banner')).queryByRole('button', {
      name: 'Delete'
    })
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /unlink/ })).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Restore' }));
  expect(restoreGuideline).toHaveBeenCalledWith({ id: '42' });
});

it('keeps delete dialog content explicit if guideline data disappears', async () => {
  const user = userEvent.setup();
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: true,
    isAdmin: false
  });
  setGuidelineResult(guideline);
  renderPage();

  setGuidelineResult(null);
  await user.click(screen.getByRole('button', { name: 'Delete' }));

  expect(screen.getByText('Delete this Guideline?')).toBeVisible();
});

it('permanently deletes an already soft-deleted guideline', async () => {
  const user = userEvent.setup();
  const deleteGuideline = vi.fn().mockResolvedValue(undefined);
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: false,
    isAdmin: true
  });
  useDeleteGuideline.mockReturnValue({
    mutateAsync: deleteGuideline,
    isPending: false,
    reset: vi.fn()
  });
  setGuidelineResult({ ...guideline, isDeleted: true });
  renderPage();

  await user.click(screen.getByRole('button', { name: 'Permanently delete' }));
  const dialog = screen.getByRole('dialog', {
    name: 'Permanently delete this Guideline?'
  });
  expect(
    within(dialog).getByText('Permanently delete this Guideline?')
  ).toBeVisible();
  await user.click(
    within(dialog).getByRole('button', { name: 'Permanently delete' })
  );

  expect(deleteGuideline).toHaveBeenCalledWith({
    id: '42',
    isPermanent: true
  });
  expect(await screen.findByText('Guidelines list')).toBeVisible();
});

it('does not expose permanent deletion to a Moderator-only user', () => {
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: true,
    isAdmin: false
  });
  setGuidelineResult({ ...guideline, isDeleted: true });
  renderPage();
  expect(screen.getByRole('button', { name: 'Restore' })).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Permanently delete' })
  ).toBeNull();
});

it('stops showing action loading when a soft delete returns stale data', async () => {
  const user = userEvent.setup();
  const deleteGuideline = vi.fn().mockResolvedValue(undefined);
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: true,
    isAdmin: false
  });
  useDeleteGuideline.mockReturnValue({
    mutateAsync: deleteGuideline,
    isPending: false,
    reset: vi.fn()
  });
  setGuidelineResult(guideline);
  renderPage();

  await user.click(screen.getByRole('button', { name: 'Delete' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' })
  );

  expect(deleteGuideline).toHaveBeenCalledWith({
    id: '42',
    isPermanent: false
  });
  expect(screen.getByTestId('responsive-actions')).toHaveAttribute(
    'data-loading',
    'false'
  );
});

it('uses the standard fetch error state', () => {
  useGuideline.mockReturnValue({
    data: null,
    error: { status: 500 },
    isPending: false,
    fetchStatus: 'idle',
    refetch: vi.fn()
  });
  renderPage();

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Unable to load guideline'
  );
});

it.each([false, true])(
  'keeps the dialog open after deletion fails and allows retry (permanent: %s)',
  async isPermanent => {
    const user = userEvent.setup();
    const failure = Object.assign(new Error('Guideline is still referenced'), {
      status: 409,
      body: { message: 'Guideline is still referenced' }
    });
    const deleteGuideline = vi
      .fn()
      .mockRejectedValueOnce(failure)
      .mockResolvedValue(undefined);
    const queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } }
    });
    useDeleteGuideline.mockImplementation(() =>
      useMutation({ mutationFn: variables => deleteGuideline(variables) })
    );
    usePermissions.mockReturnValue({
      isAuth: true,
      isModerator: true,
      isAdmin: true
    });
    setGuidelineResult({ ...guideline, isDeleted: isPermanent });
    const { unmount } = renderPage('/ui/guidelines/42', {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      )
    });
    const action = isPermanent ? 'Permanently delete' : 'Delete';
    await user.click(screen.getByRole('button', { name: action }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: action }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Guideline is still referenced'
    );
    expect(screen.getByRole('dialog')).toBeVisible();
    expect(screen.queryByText('Guidelines list')).not.toBeInTheDocument();
    expect(notificationState.onSuccess).not.toHaveBeenCalled();
    expect(useNotification().onError).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: action }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
    expect(deleteGuideline).toHaveBeenCalledTimes(2);
    expect(deleteGuideline).toHaveBeenLastCalledWith({
      id: '42',
      isPermanent
    });
    expect(notificationState.onSuccess).toHaveBeenCalledOnce();
    if (isPermanent) {
      expect(screen.getByText('Guidelines list')).toBeVisible();
    } else {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        guideline.title
      );
    }
    unmount();
    queryClient.clear();
  }
);

it('keeps the scope placeholder visible while data is unavailable', () => {
  setGuidelineResult(null);
  renderPage();

  expect(
    screen
      .getByRole('heading', { name: 'Applies to' })
      .closest('section')
      .querySelector('.MuiSkeleton-root')
  ).toBeInTheDocument();
});

it('restores a soft-deleted guideline returned by the detail endpoint', async () => {
  const user = userEvent.setup();
  const restoreGuideline = vi.fn().mockResolvedValue(undefined);
  usePermissions.mockReturnValue({
    isAuth: true,
    isModerator: true,
    isAdmin: false
  });
  useGuideline.mockReturnValue({
    data: { ...guideline, isDeleted: true },
    error: null,
    isPending: false,
    fetchStatus: 'idle',
    refetch: vi.fn()
  });
  useRestoreGuideline.mockReturnValue({
    mutateAsync: restoreGuideline,
    isPending: false
  });

  renderPage();

  expect(screen.getByText('This Guideline has been deleted')).toBeVisible();
  expect(screen.queryByText('Unable to load guideline')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Restore' }));
  expect(restoreGuideline).toHaveBeenCalledWith({ id: '42' });
});
