import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';

import Documents from './index';

const permissions = vi.hoisted(() => ({ isAuth: true }));
vi.mock('@/hooks', () => ({
  usePermissions: () => permissions,
  useOnlineStatus: () => true,
  useIsDesktopLayout: () => true,
  useAuthNavigate: () => vi.fn(),
  useLinkDocumentsToEntrance: () => ({ mutateAsync: vi.fn() }),
  useUnlinkDocumentToEntrance: () => ({ mutate: vi.fn() })
}));
vi.mock('@/components/common/Layouts/Fixed/ScrollableContent', () => ({
  default: ({ icon, content }) => (
    <div>
      {icon !== undefined && <div data-testid="action-slot">{icon}</div>}
      {content}
    </div>
  )
}));
vi.mock('@/components/appli/SearchDocumentForm', () => ({
  default: () => <div data-testid="association-form" />
}));
vi.mock('@/pages/EntityCreation/entityConfig', () => ({
  EntityIcon: () => null
}));

const renderDocuments = isEditAllowed => (
  <IntlProvider locale="en" messages={{}} onError={() => {}}>
    <MemoryRouter>
      <Documents documents={[]} entranceId={42} isEditAllowed={isEditAllowed} />
    </MemoryRouter>
  </IntlProvider>
);

describe('entrance document association permissions', () => {
  beforeEach(() => {
    permissions.isAuth = true;
  });

  it.each(['deleted entrance', 'logged out'])(
    'removes the open search and the action slot for a %s',
    reason => {
      const { rerender } = render(renderDocuments(true));
      fireEvent.click(screen.getByRole('button', { name: 'Add a document' }));
      fireEvent.click(screen.getByTestId('associate-documents-button'));
      expect(screen.getByTestId('association-form')).toBeInTheDocument();

      if (reason === 'logged out') permissions.isAuth = false;
      rerender(renderDocuments(reason !== 'deleted entrance'));

      expect(screen.queryByTestId('association-form')).not.toBeInTheDocument();
      expect(screen.queryByTestId('action-slot')).not.toBeInTheDocument();
    }
  );
});

describe('entrance document previews', () => {
  const file = (id, fileName) => ({
    id,
    fileName,
    completePath: `https://example.org/${id}`,
    thumbnails: { small: `https://example.org/${id}/small` }
  });

  it('groups media by document while preserving the full gallery order', () => {
    const onMediaClick = vi.fn();
    const photos = Array.from({ length: 7 }, (_, index) =>
      file(index, `Photo-${index}.jpg`)
    );
    render(
      <IntlProvider locale="en" messages={{}} onError={() => {}}>
        <MemoryRouter>
          <Documents
            documents={[
              { id: 1, title: 'Access', type: 'Image', files: photos }
            ]}
            entranceId={42}
            onMediaClick={onMediaClick}
            onExplore={vi.fn()}
          />
        </MemoryRouter>
      </IntlProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Access' })).toHaveAttribute(
      'href',
      '/ui/documents/1'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Photo-6.jpg' }));
    const [gallery, index] = onMediaClick.mock.calls[0];
    expect(gallery.map(item => item.id)).toEqual(photos.map(item => item.id));
    expect(index).toBe(6);
  });

  it('shortens the caption without changing the original drawing or inferring its content', () => {
    const onExplore = vi.fn();
    const files = [file(1, 'Survey - 1997.png'), file(2, 'scan.jpg')];
    render(
      <IntlProvider locale="en" messages={{}} onError={() => {}}>
        <MemoryRouter>
          <Documents
            documents={[
              { id: 2, title: 'Survey', type: 'Topographic Drawing', files }
            ]}
            entranceId={42}
            onExplore={onExplore}
          />
        </MemoryRouter>
      </IntlProvider>
    );
    expect(screen.getByText('scan')).toBeInTheDocument();
    fireEvent.click(screen.getByText('1997'));
    expect(onExplore).toHaveBeenCalledWith('Survey', files, files[0]);
    expect(
      screen.getByRole('button', { name: 'Survey - 1997.png' })
    ).toBeInTheDocument();
  });
});
