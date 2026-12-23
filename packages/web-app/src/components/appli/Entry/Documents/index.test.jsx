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
  CountBadge: ({ count }) => <span>{count}</span>,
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

  it.each([6, 10, 11])(
    'shows a single gallery with up to ten of %i files',
    count => {
      const onMediaClick = vi.fn();
      const photos = Array.from({ length: count }, (_, index) =>
        file(index, `Photo-${index}.jpg`)
      );
      render(
        <IntlProvider locale="en" messages={{}} onError={() => {}}>
          <MemoryRouter>
            <Documents
              documents={[
                {
                  id: 1,
                  title: 'Access',
                  type: 'Image',
                  files: photos.slice(0, 3)
                },
                {
                  id: 2,
                  title: 'Inside',
                  type: 'Image',
                  files: photos.slice(3)
                }
              ]}
              entranceId={42}
              onMediaClick={onMediaClick}
              onExplore={vi.fn()}
            />
          </MemoryRouter>
        </IntlProvider>
      );
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /Photo-/ })).toHaveLength(
        Math.min(10, count)
      );
      fireEvent.click(screen.getByRole('button', { name: 'Photo-3.jpg' }));
      const [gallery, index] = onMediaClick.mock.calls[0];
      expect(gallery.map(item => item.id)).toEqual(photos.map(item => item.id));
      expect(index).toBe(3);
      expect(gallery[index]).toMatchObject({
        documentId: 2,
        documentType: 'Image'
      });
      const expand = screen.queryByRole('button', { name: /^Show more/ });
      if (count > 10) {
        expect(expand).toHaveTextContent(`Show more (+${count - 10})`);
        fireEvent.click(expand);
        expect(expand).toHaveAttribute('aria-expanded', 'true');
        expect(expand).toHaveAccessibleName(/^Show less/);
        fireEvent.click(screen.getByRole('button', { name: 'Photo-10.jpg' }));
        expect(onMediaClick).toHaveBeenLastCalledWith(gallery, 10);
        fireEvent.click(expand);
        expect(expand).toHaveAttribute('aria-expanded', 'false');
        expect(expand).toHaveFocus();
        expect(screen.getAllByRole('button', { name: /Photo-/ })).toHaveLength(
          10
        );
      } else expect(expand).not.toBeInTheDocument();
    }
  );

  it('opens the selected drawing with all topographies in display order', () => {
    const onExplore = vi.fn();
    const files = [file(1, 'Survey - 1997.png'), file(2, 'scan.jpg')];
    const survey = {
      id: 2,
      title: 'Survey',
      type: 'Topographic Drawing',
      files,
      datePublication: '1997',
      description: '  SURVEY '
    };
    const recent = {
      ...survey,
      id: 3,
      title: 'Recent survey',
      description: 'Lower level',
      datePublication: '2021',
      files: [file(3, 'latest.jpg')]
    };
    const older = {
      ...survey,
      id: 4,
      title: 'Historic survey',
      description: 'Historic survey',
      datePublication: '1970',
      files: [file(4, 'archive.jpg')]
    };
    render(
      <IntlProvider locale="en" messages={{}} onError={() => {}}>
        <MemoryRouter>
          <Documents
            documents={[older, survey, recent]}
            entranceId={42}
            onExplore={onExplore}
          />
        </MemoryRouter>
      </IntlProvider>
    );
    expect(screen.queryByText('scan')).not.toBeInTheDocument();
    expect(screen.queryByText('1997')).not.toBeInTheDocument();
    expect(screen.queryByText('SURVEY')).not.toBeInTheDocument();
    expect(screen.getByText('Lower level')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'archive.jpg' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Survey - 1997.png' }));
    expect(onExplore).toHaveBeenCalledWith([recent, survey, older], files[0]);
  });
});
