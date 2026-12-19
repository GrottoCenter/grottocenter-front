import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import Organization from './index';
import Details from './Details';

vi.mock('@/hooks', () => ({
  usePermissions: () => ({ isAuth: true, isAdmin: true, isModerator: true }),
  useOnlineStatus: () => true,
  useIsDesktopLayout: () => true,
  useDeleteOrganization: () => ({ mutate: vi.fn() }),
  useRestoreOrganization: () => ({ mutate: vi.fn() }),
  useJoinOrganization: () => ({ mutateAsync: vi.fn() }),
  useLeaveOrganization: () => ({ mutateAsync: vi.fn() }),
  useSharePage: () => vi.fn(),
  useRecentChangesFeed: () => ({ data: { changes: [] }, isPending: false })
}));
vi.mock('@/hooks/usePostDeletion', () => ({
  usePostDeletion: () => ({
    onDeleted: vi.fn()
  })
}));
vi.mock('@/components/common/card/Deleted', () => ({
  DeletedCard: () => (
    <p data-testid="deleted-organization">Deleted organization</p>
  ),
  DeleteConfirmationDialog: () => null,
  DELETED_ENTITIES: { organization: 'organization' }
}));
vi.mock('@/components/common/Layouts/Fixed/ScrollableContent', () => ({
  default: ({ title, content, icon, anchorId }) => (
    <section data-testid={anchorId}>
      <h2>{title}</h2>
      {icon}
      {content}
    </section>
  )
}));
vi.mock('@/components/common/RelatedCaves/RelatedCaves', () => ({
  default: ({ canManageCaves }) => (
    <p data-testid="exploration-permission">
      {canManageCaves ? 'editable' : 'read-only'}
    </p>
  )
}));
vi.mock(
  '@/components/common/DocumentsList/OrganizationDocumentReferences',
  () => ({
    default: () => null,
    DocumentReferencesSubheader: () => null
  })
);
vi.mock('@/components/common/Maps/common/MapContainer', () => ({
  default: () => null
}));

const renderOrganization = (
  type,
  isPreview = false,
  { isDeleted = false, initialEntries = ['/'] } = {}
) =>
  renderWithProviders(
    <MemoryRouter initialEntries={initialEntries}>
      <Organization
        isLoading={false}
        isPreview={isPreview}
        organization={{
          id: 42,
          name: 'Example organization',
          type,
          isDeleted,
          cavers: [{ id: 1, nickname: 'Caver' }],
          exploredEntrances: [{ id: 7, name: 'An entrance' }],
          exploredNetworks: [{ id: 8, name: 'A network' }]
        }}
      />
    </MemoryRouter>,
    { messages }
  );

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

it('retains the untitled summary, contact links and description inside shared panels', () => {
  renderWithProviders(
    <MemoryRouter>
      <Details
        organization={{
          id: 42,
          name: 'Example organization',
          type: 'SPELEOLOGY',
          address: 'Example address',
          mail: 'contact@example.org',
          url: 'https://example.org',
          customMessage: '**Organization description**'
        }}
      />
    </MemoryRouter>,
    { messages }
  );
  const summary = screen.getByTestId('organization-summary');
  expect(within(summary).queryByRole('heading')).toBeNull();
  expect(summary).toHaveTextContent('Documents');
  const contact = screen.getByTestId('organization-contact');
  expect(
    within(contact).getByRole('heading', { name: 'Contact', level: 2 })
  ).toBeVisible();
  expect(contact).toHaveTextContent('Example address');
  expect(
    within(contact).getByRole('link', { name: 'contact@example.org' })
  ).toHaveAttribute('href', 'mailto:contact@example.org');
  expect(
    within(contact).getByRole('link', { name: 'https://example.org' })
  ).toHaveAttribute('href', 'https://example.org');
  expect(
    screen.getByRole('heading', { name: 'Description', level: 2 })
  ).toBeVisible();
  expect(
    screen.getByText('Organization description', { selector: 'strong' })
  ).toBeVisible();
});

it.each(['SPELEOLOGY', 'CAVE_RESCUE', 'RESEARCH', null, undefined, ''])(
  'shows membership and exploration controls for %s',
  type => {
    renderOrganization(type);
    expect(screen.getByTestId('members')).toBeInTheDocument();
    expect(screen.getByTestId('related-caves')).toBeInTheDocument();
    expect(screen.getByAltText('cavers')).toBeInTheDocument();
    expect(screen.getByAltText('networks')).toBeInTheDocument();
    expect(screen.getByAltText('entrances')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('organization-properties')).getByTestId(
        'organization-type-label'
      )
    ).not.toBeEmptyDOMElement();
  }
);

it('keeps the full organization details but hides every editing control in preview', () => {
  renderOrganization('SPELEOLOGY', true);

  expect(screen.getByTestId('organization-properties')).toBeInTheDocument();
  expect(screen.getByTestId('members')).toBeInTheDocument();
  expect(screen.getByTestId('related-caves')).toBeInTheDocument();
  expect(screen.getByTestId('authored-documents')).toBeInTheDocument();
  expect(screen.getByTestId('exploration-permission')).toHaveTextContent(
    'read-only'
  );
  for (const action of [
    'Copy link',
    'Edit properties',
    'Delete',
    'Join organization',
    'Add a cave',
    'Remove from organization'
  ]) {
    expect(screen.queryByRole('button', { name: action })).toBeNull();
  }
});

it('retains the usual controls outside the preview', () => {
  renderOrganization('SPELEOLOGY');

  expect(screen.getByTestId('exploration-permission')).toHaveTextContent(
    'editable'
  );
  expect(
    screen.getByRole('button', { name: 'Edit properties' })
  ).toBeInTheDocument();
});

it('keeps recent member contributions in a separate lazy tab', () => {
  renderOrganization('SPELEOLOGY');
  expect(screen.queryByTestId('activities')).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: 'Activities' }));
  expect(screen.getByTestId('activities')).toBeVisible();
  expect(screen.getByTestId('members')).not.toBeVisible();
  expect(screen.getByTestId('authored-documents')).not.toBeVisible();
  expect(screen.queryByTestId('see-all-recent-changes')).toBeNull();
});

it.each(['/', '/?tab=activities'])(
  'hides activity on a deleted organization at %s',
  path => {
    renderOrganization('SPELEOLOGY', false, {
      isDeleted: true,
      initialEntries: [path]
    });
    expect(screen.queryByRole('tab', { name: 'Activities' })).toBeNull();
    expect(screen.queryByTestId('activities')).toBeNull();
    expect(screen.getByTestId('deleted-organization')).toBeVisible();
    expect(screen.getByTestId('organization-properties')).toBeVisible();
  }
);

it('shows a failed preview without a retry action', () => {
  renderWithProviders(
    <MemoryRouter>
      <Organization
        isPreview
        isLoading={false}
        error={new Error('Unavailable')}
        organization={null}
      />
    </MemoryRouter>,
    { messages }
  );

  expect(screen.getByTestId('fetch-error-state')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
});

it.each([
  'EDITION',
  'LIBRARY',
  'ADMINISTRATION',
  'NATURE_CONSERVATION',
  'OTHER',
  'FUTURE'
])(
  'hides membership and exploration without discarding document roles for %s',
  type => {
    renderOrganization(type);
    expect(screen.queryByTestId('members')).not.toBeInTheDocument();
    expect(screen.queryByTestId('related-caves')).not.toBeInTheDocument();
    expect(screen.queryByAltText('cavers')).not.toBeInTheDocument();
    expect(screen.queryByAltText('networks')).not.toBeInTheDocument();
    expect(screen.queryByAltText('entrances')).not.toBeInTheDocument();
    expect(screen.getByTestId('authored-documents')).toBeInTheDocument();
    expect(screen.getByTestId('published-documents')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Join organization' })
    ).not.toBeInTheDocument();
  }
);
