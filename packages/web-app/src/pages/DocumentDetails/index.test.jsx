import { useState } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import {
  useDocument,
  useLinkDocumentsToPoint,
  useLinkDocumentsToCave,
  useLinkDocumentToMassif,
  useUnlinkDocumentToCave,
  usePermissions,
  useRestoreDocument,
  useUnlinkDocumentToEntrance,
  useUnlinkDocumentToMassif,
  useUnlinkDocumentFromPoint
} from '@/hooks';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import { getOrganizationIconSource } from '@/utils/organizationIcons';
import DocumentDetails from './index';

vi.mock('@/hooks', () => ({
  useDocument: vi.fn(),
  useDocumentChildren: () => ({ data: [], isPending: false }),
  useLanguages: () => ({ data: [], isPending: false }),
  useLicenses: () => ({ data: [] }),
  findLicenseByName: () => undefined,
  usePermissions: vi.fn(),
  useDeleteDocument: () => ({ mutate: vi.fn() }),
  useRestoreDocument: vi.fn(),
  useLinkDocumentToEntrances: () => ({ mutateAsync: vi.fn() }),
  useLinkDocumentsToPoint: vi.fn(),
  useLinkDocumentsToCave: vi.fn(),
  useLinkDocumentToMassif: vi.fn(),
  useUnlinkDocumentToCave: vi.fn(),
  useEntrance: () => ({ data: undefined, isFetching: false, isError: false }),
  useEntitySearch: ([collection]) => ({
    inputValue: '',
    setInputValue: vi.fn(),
    results:
      collection === 'massifs'
        ? [
            { id: '7', name: 'Vercors', _type: 'massifs' },
            { id: '42', name: 'Vercors', _type: 'massifs' }
          ]
        : [
            { id: 8, name: 'Single cave', nbEntrances: 1, _type: 'caves' },
            { id: 9, name: 'Alpine network', nbEntrances: 2, _type: 'caves' }
          ]
  }),
  useMeasuredHeight: () => [null, 0],
  usePoints: () => ({
    data: {
      points: [
        { id: 8, label: 'Station', underground: true },
        { id: 9, label: 'Station', underground: false },
        { id: 10, label: 'Station', isDeleted: true }
      ],
      total: 3
    },
    isFetching: false,
    isPaused: false,
    refetch: vi.fn()
  }),
  useUnlinkDocumentToEntrance: vi.fn(),
  useUnlinkDocumentToMassif: vi.fn(),
  useUnlinkDocumentFromPoint: vi.fn(),
  useSharePage: () => vi.fn(),
  useOnlineStatus: () => true,
  useIsDesktopLayout: () => true,
  useAnchorScroll: () => {},
  useDebounce: value => value,
  useQuickSearch: () => ({ data: { results: [] }, isFetching: false })
}));

// Keep source selection observable without loading PDF workers or making
// external requests. The search dependency tree is unrelated to these tests.
vi.mock('@/components/common/PdfPreview', () => ({
  default: ({ src }) => <div data-testid="pdf-preview" data-src={src} />
}));
vi.mock('@/components/appli/SearchEntranceForm', () => ({
  default: () => null
}));

// Importing the icon barrel opens thousands of modules on Windows. Keep the
// actual page, linked cards and confirmation dialog, with inert icon artwork.
vi.mock('@mui/icons-material', () => {
  const MockIcon = () => null;
  return {
    Article: MockIcon,
    ChevronLeft: MockIcon,
    ChevronRight: MockIcon,
    EventAvailable: MockIcon,
    Image: MockIcon,
    InsertDriveFile: MockIcon,
    NavigateNext: MockIcon,
    PictureAsPdf: MockIcon,
    TableChart: MockIcon,
    ZoomIn: MockIcon,
    ZoomOut: MockIcon
  };
});

// Raw document query data: the page must supply canUnlink and route callbacks.
// Sharing IDs across entity types catches accidental use of a foreign endpoint.
const document = {
  id: 123,
  title: 'Cave survey',
  type: 'Article',
  dateInscription: '2026-01-01T00:00:00Z',
  isValidated: true,
  isDeleted: false,
  authors: [],
  authorsOrganization: [],
  massifs: [{ id: 7, name: 'Vercors' }],
  cave: { id: 7, name: 'Survey network' },
  entrances: [{ id: 7, name: 'Survey entrance' }],
  point: { id: 7, label: 'Underground station' }
};

const renderPage = (hideActions = false, isPreview = false) =>
  renderWithProviders(
    <MemoryRouter initialEntries={['/ui/documents/123']}>
      <Routes>
        <Route
          path="/ui/documents/:documentId"
          element={
            <DocumentDetails hideActions={hideActions} isPreview={isPreview} />
          }
        />
      </Routes>
    </MemoryRouter>,
    { messages }
  );

beforeEach(() => {
  vi.clearAllMocks();
  useDocument.mockReturnValue({
    data: document,
    isPending: false,
    isPaused: false,
    error: null,
    refetch: vi.fn()
  });
  usePermissions.mockReturnValue({ isAuth: true, isModerator: true });
  useRestoreDocument.mockReturnValue({ mutate: vi.fn() });
  useLinkDocumentToMassif.mockReturnValue({
    mutate: vi.fn(),
    isPending: false
  });
  useLinkDocumentsToCave.mockReturnValue({ mutate: vi.fn(), isPending: false });
  useUnlinkDocumentToCave.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false
  });
  useLinkDocumentsToPoint.mockReturnValue({
    mutate: vi.fn(),
    isPending: false
  });
  useUnlinkDocumentToEntrance.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false
  });
  useUnlinkDocumentToMassif.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false
  });
  useUnlinkDocumentFromPoint.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false
  });
});

it('renders the loading state before the document is available', () => {
  useDocument.mockReturnValue({ data: undefined, isPending: true });
  renderPage();
  expect(screen.queryByText(document.title)).not.toBeInTheDocument();
  expect(screen.queryByTestId('create-child-document')).not.toBeInTheDocument();
});

it('offers a retry when document details could not be loaded', () => {
  useDocument.mockReturnValue({
    data: undefined,
    isPending: false,
    error: new Error('Unavailable'),
    refetch: vi.fn()
  });
  renderPage();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
});

it('shows full author names and shared attributions without changing profile links', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      authors: [
        {
          id: 1,
          nickname: 'jdupont',
          name: 'Jean',
          surname: 'Dupont',
          type: 'CAVER'
        },
        {
          id: 2,
          nickname: 'amartin',
          name: 'Alice',
          surname: 'Martin',
          type: 'AUTHOR'
        },
        {
          id: 33,
          nickname: 'Unknown',
          name: 'Unknown',
          surname: 'Unknown',
          type: 'AUTHOR'
        }
      ]
    }
  });
  renderPage();
  for (const [id, name] of [
    [1, 'Jean Dupont'],
    [2, 'Alice Martin'],
    [33, messages['authorDuplicates.unknownAuthor']]
  ]) {
    expect(
      screen.getByRole('link', { name: new RegExp(name) })
    ).toHaveAttribute('href', `/ui/persons/${id}`);
  }
  expect(screen.queryByText('Unknown Unknown', { exact: false })).toBeNull();
});

it.each(['Report', 'Text'])(
  'shows a copyable bibliographic reference for a %s',
  type => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        type,
        datePublication: '2024-06-01',
        authorsOrganization: [{ id: 42, name: 'Caving Club' }]
      }
    });
    renderPage();

    expect(screen.getByText('Bibliographic reference')).toBeVisible();
    expect(
      screen.getByText('Cave survey', { selector: 'cite' }).parentElement
    ).toHaveTextContent('Caving Club, 2024. Cave survey.');
    expect(
      screen.getByRole('button', { name: 'Copy reference' })
    ).toBeVisible();
  }
);

it('describes the granted license on an authorization without attachments', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      type: 'Authorization To Publish',
      license: 'CC-BY-SA',
      files: []
    }
  });
  renderPage();
  expect(screen.getByText('Granted license')).toBeVisible();
  expect(screen.getByRole('img', { name: 'CC-BY-SA' })).toBeVisible();
  expect(
    screen.getByText(messages['documentForm.grantedLicenseScope'])
  ).toBeVisible();
});

it.each([
  ['Collection', 'Issue'],
  ['Issue', 'Article']
])('offers contextual creation from an empty %s', async (type, childType) => {
  useDocument.mockReturnValue({
    data: { ...document, type },
    isPending: false
  });
  renderPage();
  const action = screen.getByRole('link', { name: 'New' });
  expect(action).toHaveAttribute(
    'href',
    `/ui/entity/add/document?type=${childType}&parentId=123`
  );
  expect(action).toHaveTextContent('New');
  expect(within(action).getByTestId('AddCircleIcon')).toBeInTheDocument();
  if (type === 'Issue') {
    expect(screen.getByText('No articles in this issue.')).toBeVisible();
    const section = action.closest('.MuiCard-root');
    const collapse = section.querySelector('.MuiCollapse-root');
    await userEvent.setup().click(action);
    expect(collapse).toHaveClass('MuiCollapse-entered');
  }
});

it.each([
  ['anonymous', false, false, false, false],
  ['deleted', true, true, false, false],
  ['hidden actions', true, false, true, false],
  ['preview', true, false, false, true]
])(
  'hides contextual creation for %s',
  (_label, isAuth, isDeleted, hideActions, isPreview) => {
    usePermissions.mockReturnValue({ isAuth, isModerator: true });
    useDocument.mockReturnValue({
      data: { ...document, type: 'Issue', isDeleted },
      isPending: false
    });
    renderPage(hideActions, isPreview);
    expect(screen.queryByRole('link', { name: 'New' })).not.toBeInTheDocument();
  }
);

it.each([
  ['administrator only', { isAdmin: true, isModerator: false }],
  ['moderator only', { isAdmin: false, isModerator: true }]
])('allows %s to restore a deleted document', async (_role, roles) => {
  const user = userEvent.setup();
  usePermissions.mockReturnValue({ isAuth: true, ...roles });
  useDocument.mockReturnValue({
    data: { ...document, isDeleted: true },
    isPending: false,
    refetch: vi.fn()
  });
  const restore = useRestoreDocument().mutate;
  renderPage();

  await user.click(screen.getByRole('button', { name: 'Restore' }));
  expect(restore).toHaveBeenCalledExactlyOnceWith({ id: document.id });
});

it.each([true, false])(
  'does not offer document restoration to ordinary readers (authenticated: %s)',
  isAuth => {
    usePermissions.mockReturnValue({
      isAuth,
      isAdmin: false,
      isModerator: false
    });
    useDocument.mockReturnValue({
      data: { ...document, isDeleted: true },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    expect(
      screen.queryByRole('button', { name: 'Restore' })
    ).not.toBeInTheDocument();
  }
);

it.each(['EDITION', 'SPELEOLOGY', null, undefined, 'FUTURE'])(
  'uses the editor organization type %s for its icon and keeps its link',
  type => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        editor: { id: 42, name: 'Document publisher', type }
      },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    const link = screen.getByRole('link', { name: 'Document publisher' });
    expect(link).toHaveAttribute('href', '/ui/organizations/42');
    const icon = link.parentElement.querySelector('img');
    expect(icon).toHaveAttribute('src', getOrganizationIconSource(type));
    expect(icon).toHaveAttribute('alt', '');
  }
);

describe('document breadcrumbs', () => {
  const issue = { id: 456, type: 'Issue', title: 'Parent issue' };
  const collection = { id: 789, type: 'Collection', title: 'Parent journal' };
  const getBreadcrumbs = () =>
    within(screen.getByRole('navigation', { name: 'Navigation' }));

  it.each([
    ['the issue lookup succeeds', {}],
    [
      'a refetch fails with the issue still cached',
      { isError: true, isRefetchError: true, error: new Error('Unavailable') }
    ]
  ])(
    'links to the journal and issue in order when %s',
    (_description, state) => {
      useDocument.mockImplementation(id =>
        id === issue.id
          ? { ...state, data: { ...issue, parent: collection } }
          : { data: { ...document, parent: issue } }
      );
      renderPage();

      expect(useDocument).toHaveBeenCalledWith(issue.id, {
        skipErrorNotification: true
      });
      const [journalLink, issueLink] = getBreadcrumbs().getAllByRole('link');
      expect(journalLink).toHaveAccessibleName(collection.title);
      expect(journalLink).toHaveAttribute('href', '/ui/documents/789');
      expect(issueLink).toHaveAccessibleName(issue.title);
      expect(issueLink).toHaveAttribute('href', '/ui/documents/456');
    }
  );

  it('uses an embedded journal without looking up the issue for navigation', () => {
    useDocument.mockReturnValue({
      data: { ...document, parent: { ...issue, parent: collection } }
    });
    renderPage(false, true);

    expect(getBreadcrumbs().getAllByRole('link')).toHaveLength(2);
    expect(useDocument.mock.calls.map(([id]) => id)).not.toContain(issue.id);
  });

  it.each([
    ['is pending', { isPending: true }],
    ['fails', { isError: true, error: new Error('Forbidden') }],
    ['returns no journal', { data: issue }],
    [
      'returns a deleted journal',
      { data: { ...issue, parent: { ...collection, isDeleted: true } } }
    ],
    [
      'returns a circular relation',
      { data: { ...issue, parent: { ...collection, id: issue.id } } }
    ]
  ])('keeps the issue link when its lookup %s', (_description, result) => {
    useDocument.mockImplementation(id =>
      id === issue.id ? result : { data: { ...document, parent: issue } }
    );
    renderPage();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toBeVisible();
    expect(heading).toHaveTextContent(document.title);
    expect(getBreadcrumbs().getAllByRole('link')).toHaveLength(1);
    expect(
      getBreadcrumbs().getByRole('link', { name: issue.title })
    ).toHaveAttribute('href', '/ui/documents/456');
  });

  it('keeps just the journal link on the issue page', () => {
    useDocument.mockReturnValue({
      data: { ...document, type: 'Issue', parent: collection }
    });
    renderPage();

    expect(getBreadcrumbs().getAllByRole('link')).toHaveLength(1);
    expect(useDocument.mock.calls.map(([id]) => id)).not.toContain(
      collection.id
    );
  });
});

describe('external PDF fallback', () => {
  const ownUrl = 'https://example.org/article.pdf';
  const parentUrl = 'https://example.org/issue.pdf?download=1';
  const parent = {
    id: 456,
    type: 'Issue',
    title: 'Parent issue',
    identifier: parentUrl,
    identifierType: 'url'
  };

  const hostedPdf = { fileName: 'issue.pdf', completePath: parentUrl };

  it.each([
    ['a hosted PDF', [hostedPdf], 'CC-BY-SA', true],
    ['an external PDF and a cover', [{ fileName: 'cover.jpg' }], 'CC-BY', true],
    ['an external PDF alone', [], 'CC-BY', false],
    ['a hosted PDF without a license', [hostedPdf], null, false]
  ])(
    'uses the issue metadata license rule when the source has %s',
    (_description, files, license, displaysLicense) => {
      const issue = { ...parent, files };
      useDocument.mockImplementation(id => ({
        data:
          String(id) === '456'
            ? { ...issue, license }
            : { ...document, parent: issue, pages: '12', license: 'CC-BY-SA' }
      }));
      renderPage();

      expect(useDocument).toHaveBeenCalledWith(issue.id, {
        skipErrorNotification: false
      });
      expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
        'data-src',
        `${parentUrl}#page=12`
      );
      const metadata = within(
        screen.getByRole('heading', { name: 'Metadata' }).closest('section')
      );
      if (displaysLicense) {
        expect(metadata.getByText('Issue license')).toBeVisible();
        expect(metadata.getByRole('img', { name: license })).toBeVisible();
      } else {
        expect(metadata.queryByText('Issue license')).not.toBeInTheDocument();
      }
    }
  );

  it.each([
    [
      'License for attached files',
      { files: [{ fileName: 'article.pdf', completePath: ownUrl }] }
    ],
    ['License', { option: 'License in files' }],
    ['License', { license: 'CC-BY-NC' }]
  ])(
    'prefers the article license (%s) over the issue license',
    (label, overrides) => {
      const data = { ...document, parent, license: 'CC-BY-SA', ...overrides };
      useDocument.mockImplementation(id => ({
        data:
          id === parent.id
            ? { ...parent, files: [hostedPdf], license: 'CC-BY' }
            : data
      }));
      renderPage();

      const metadata = within(
        screen.getByRole('heading', { name: 'Metadata' }).closest('section')
      );
      expect(metadata.getByText(label)).toBeVisible();
      expect(metadata.getByRole('img', { name: data.license })).toBeVisible();
      expect(metadata.queryByText('Issue license')).toBeNull();
      expect(useDocument.mock.calls.map(([id]) => id)).toContain(parent.id);
    }
  );

  it('leaves the issue license out when the article links to its own PDF', () => {
    useDocument.mockImplementation(id => ({
      data:
        id === parent.id
          ? { ...parent, files: [hostedPdf], license: 'CC-BY' }
          : {
              ...document,
              parent,
              license: 'CC-BY-SA',
              identifier: ownUrl,
              identifierType: 'url'
            }
    }));
    renderPage();
    expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
      'data-src',
      ownUrl
    );
    expect(screen.queryByText('Issue license')).toBeNull();
    expect(useDocument.mock.calls.map(([id]) => id)).toContain(parent.id);
  });

  it.each([
    ['parent URL identifier', { parent }, parentUrl],
    [
      'parent URL with a positive offset',
      { parent: { ...parent, identifierPdfPageOffset: 1 }, pages: '12-18' },
      `${parentUrl}#page=13`
    ],
    [
      'parent URL with a negative offset',
      { parent: { ...parent, identifierPdfPageOffset: -10 }, pages: '12-18' },
      `${parentUrl}#page=2`
    ],
    [
      'article URL without the parent offset',
      {
        parent: { ...parent, identifierPdfPageOffset: 1 },
        identifier: ownUrl,
        identifierType: 'url',
        pages: '12-18'
      },
      ownUrl
    ],
    [
      'parent URL at the article page',
      { parent, pages: '12-18' },
      `${parentUrl}#page=12`
    ],
    [
      'first article range',
      { parent, pages: '12-18, 24-26' },
      `${parentUrl}#page=12`
    ],
    ['single article page', { parent, pages: '12' }, `${parentUrl}#page=12`],
    ['invalid article pages', { parent, pages: 'iv, 0, 18-12' }, parentUrl],
    [
      'parent URL with an existing destination',
      {
        parent: { ...parent, identifier: `${parentUrl}#page=4&zoom=125` },
        pages: '12-18'
      },
      `${parentUrl}#page=12&zoom=125`
    ],
    [
      'document URL before parent URL',
      { parent, identifier: ownUrl, identifierType: 'url', pages: '12-18' },
      ownUrl
    ],
    [
      'parent URL despite a PDF link in the document description',
      { parent, description: `Read ${ownUrl}.`, pages: '12-18' },
      `${parentUrl}#page=12`
    ]
  ])('uses the %s', (_label, data, expectedUrl) => {
    useDocument.mockReturnValue({ data: { ...document, ...data } });
    renderPage();

    expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
      'data-src',
      expectedUrl
    );
    const metadataSection = screen
      .getByRole('heading', { name: 'Metadata' })
      .closest('section');
    expect(within(metadataSection).getByRole('alert')).toHaveTextContent(
      messages[
        'This PDF is displayed from an external website. Grottocenter does not host it and claims no rights over it.'
      ]
    );
  });

  it.each([
    ['no parent', {}],
    ['missing parent identifier fields', { parent: { id: 456 } }],
    ['document description only', { description: ownUrl }],
    [
      'parent description only',
      { parent: { id: 456, description: parentUrl }, pages: '12-18' }
    ],
    [
      'parent description with a non-PDF identifier',
      {
        parent: {
          ...parent,
          identifier: 'https://example.org/catalogue',
          description: parentUrl
        }
      }
    ],
    [
      'non-URL parent identifier',
      { parent: { ...parent, identifierType: 'doi' } }
    ]
  ])('renders no external preview with %s', (_label, data) => {
    useDocument.mockReturnValue({ data: { ...document, ...data } });
    renderPage();

    expect(screen.queryByTestId('pdf-preview')).not.toBeInTheDocument();
    expect(screen.queryByText('Issue license')).not.toBeInTheDocument();
    expect(
      screen.getByText('No files attached to this document.')
    ).toBeVisible();
  });

  it.each([
    [
      'document attachment',
      { files: [{ fileName: 'article.pdf', completePath: ownUrl }] },
      ownUrl
    ],
    [
      'parent attachment with article pages',
      {
        pages: '12-18',
        parent: {
          ...parent,
          files: [{ fileName: 'issue.pdf', completePath: parentUrl }]
        }
      },
      `${parentUrl}#page=12`
    ]
  ])('keeps the %s ahead of external links', (_label, data, expectedUrl) => {
    useDocument.mockReturnValue({ data: { ...document, parent, ...data } });
    renderPage();

    expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
      'data-src',
      expectedUrl
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    [1, 13],
    [-10, 2]
  ])('applies offset %s to the hosted parent PDF', (offset, expectedPage) => {
    const hostedUrl = '/files/parent.pdf';
    useDocument.mockReturnValue({
      data: {
        ...document,
        pages: '12-18',
        parent: {
          ...parent,
          files: [
            { fileName: 'cover.jpg', completePath: '/files/cover.jpg' },
            {
              fileName: 'issue.PDF',
              completePath: hostedUrl,
              pdfPageOffset: offset
            }
          ]
        }
      }
    });
    renderPage();
    expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
      'data-src',
      `${hostedUrl}#page=${expectedPage}`
    );
    expect(
      screen.getByRole('link', { name: 'Pages 12-18 of Parent issue.PDF' })
    ).toHaveAttribute('href', `${hostedUrl}#page=${expectedPage}`);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([undefined, '', 'iv, 0, 18-12'])(
    'uses a hosted parent PDF without valid article pages (%s)',
    pages => {
      const hostedUrl = '/files/parent.pdf';
      useDocument.mockReturnValue({
        data: {
          ...document,
          pages,
          identifier: ownUrl,
          identifierType: 'url',
          parent: {
            ...parent,
            files: [
              { fileName: 'cover.jpg', completePath: '/files/cover.jpg' },
              { fileName: 'issue.PDF', completePath: hostedUrl }
            ]
          }
        }
      });
      renderPage();
      expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
        'data-src',
        hostedUrl
      );
      expect(screen.getByRole('link', { name: 'issue.PDF' })).toHaveAttribute(
        'href',
        hostedUrl
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    }
  );
});

it('shows the referenced point beside other linked entities with its own icon and route', () => {
  useDocument.mockReturnValue({
    data: { ...document, point: { id: 7, label: 'Underground station' } },
    isPending: false,
    refetch: vi.fn()
  });
  renderPage();
  const link = screen.getByRole('link', { name: /Underground station/ });
  expect(link).toHaveAttribute('href', '/ui/points/7');
  expect(within(link).getByRole('img', { name: 'Point' })).toBeVisible();
  expect(screen.getByRole('link', { name: /Survey entrance/ })).toBeVisible();
  expect(screen.getByRole('link', { name: /Survey network/ })).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'unlink Underground station' })
  ).toBeEnabled();
});

it.each([false, true])(
  'shows a point-only linked entity section to readers (hidden actions: %s)',
  hideActions => {
    usePermissions.mockReturnValue({ isAuth: false, isModerator: false });
    useDocument.mockReturnValue({
      data: {
        ...document,
        massifs: [],
        cave: null,
        entrances: [],
        point: { id: 7, label: 'Underground station' }
      },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage(hideActions);
    expect(
      screen.getByRole('heading', { name: 'Linked entities' })
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: /Underground station/ })
    ).toBeVisible();
  }
);

it.each([null, undefined])(
  'does not create an empty linked entity section without a referenced point (%s)',
  point => {
    usePermissions.mockReturnValue({ isAuth: false, isModerator: false });
    useDocument.mockReturnValue({
      data: { ...document, massifs: [], cave: null, entrances: [], point },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    expect(
      screen.queryByRole('heading', { name: 'Linked entities' })
    ).not.toBeInTheDocument();
  }
);

const selectAssociation = async (user, label) => {
  await user.click(screen.getByRole('button', { name: 'Association options' }));
  await user.click(screen.getByRole('menuitem', { name: label }));
};

it('offers only networks and links the selected network to this document', async () => {
  const user = userEvent.setup();
  const data = { ...document, cave: null, point: null };
  useDocument.mockReturnValue({ data });
  usePermissions.mockReturnValue({ isAuth: true, isModerator: false });
  renderPage();
  await selectAssociation(user, 'Associate to a network');
  const submit = screen.getByTestId('confirm-network-association');
  await user.click(submit);
  expect(useLinkDocumentsToCave().mutate).not.toHaveBeenCalled();
  await user.click(screen.getByRole('combobox', { name: /Network/ }));
  expect(screen.queryByRole('option', { name: /Single cave/ })).toBeNull();
  await user.click(screen.getByRole('option', { name: /Alpine network/ }));
  await user.click(submit);
  expect(useLinkDocumentsToCave().mutate).toHaveBeenCalledWith(
    { caveId: 9, documents: [data] },
    { onSuccess: expect.any(Function) }
  );
});

it('allows a second massif with the same name but excludes the linked ID', async () => {
  const user = userEvent.setup();
  usePermissions.mockReturnValue({ isAuth: true, isModerator: false });
  renderPage();
  await selectAssociation(user, 'Associate to a massif');
  await user.click(screen.getByRole('combobox', { name: /Massif/ }));
  const options = screen.getAllByRole('option');
  expect(options).toHaveLength(1);
  await user.click(options[0]);
  await user.click(screen.getByTestId('confirm-massif-association'));
  expect(useLinkDocumentToMassif().mutate).toHaveBeenCalledExactlyOnceWith(
    { massifId: 42, document },
    { onSuccess: expect.any(Function) }
  );
  expect(useLinkDocumentsToCave().mutate).not.toHaveBeenCalled();
});

it('discards the selected network before switching to massif association', async () => {
  const user = userEvent.setup();
  useDocument.mockReturnValue({ data: { ...document, cave: null } });
  renderPage();
  await selectAssociation(user, 'Associate to a network');
  await user.click(screen.getByRole('combobox', { name: /Network/ }));
  await user.click(screen.getByRole('option', { name: /Alpine network/ }));
  await selectAssociation(user, 'Associate to a massif');
  await user.click(screen.getByTestId('confirm-massif-association'));
  expect(screen.getByRole('combobox', { name: /Massif/ })).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  expect(useLinkDocumentToMassif().mutate).not.toHaveBeenCalled();
  expect(useLinkDocumentsToCave().mutate).not.toHaveBeenCalled();
});

it('shows the resolved network even without an expanded cave', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      cave: null,
      attachedTo: { type: 'cave', id: 19, name: 'Alpine network' }
    }
  });
  renderPage();
  expect(screen.getByRole('link', { name: /Alpine network/ })).toHaveAttribute(
    'href',
    '/ui/caves/19'
  );
});

it('keeps the entrance link but hides cave unlinking if the cave ID is missing', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      cave: null,
      attachedTo: { type: 'entrance', id: 19, name: 'Single entrance' }
    }
  });
  renderPage();
  expect(screen.getByRole('link', { name: /Single entrance/ })).toHaveAttribute(
    'href',
    '/ui/entrances/19'
  );
  expect(
    screen.queryByRole('button', { name: 'unlink Single entrance' })
  ).toBeNull();
});

it('links to the single entrance but removes the cave association by cave ID', async () => {
  const user = userEvent.setup();
  useDocument.mockReturnValue({
    data: {
      ...document,
      entrances: [{ id: 19, name: 'Single entrance' }],
      attachedTo: { type: 'entrance', id: 19, name: 'Single entrance' }
    }
  });
  renderPage();
  const caveLink = screen.getByRole('link', {
    name: /Single entrance \(Cave\)/
  });
  expect(caveLink).toHaveAttribute('href', '/ui/entrances/19');
  expect(caveLink).toHaveTextContent('#19');
  expect(
    screen.getByRole('button', { name: 'unlink Single entrance' })
  ).toBeEnabled();
  await user.click(
    screen.getByRole('button', { name: 'unlink Single entrance (Cave)' })
  );
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Unlink' })
  );
  expect(useUnlinkDocumentToCave().mutateAsync).toHaveBeenCalledWith({
    caveId: 7,
    documentId: 123
  });
  expect(useUnlinkDocumentToEntrance().mutateAsync).not.toHaveBeenCalled();
});

it('lets a signed-in user confirm one point by ID on a pending document', async () => {
  const user = userEvent.setup();
  const data = { ...document, isValidated: false, point: null };
  useDocument.mockReturnValue({ data, isPending: false });
  usePermissions.mockReturnValue({ isAuth: true, isModerator: false });
  renderPage();
  await selectAssociation(user, 'Associate to a point');
  expect(
    screen.getAllByRole('button', { name: /Select Station/ })
  ).toHaveLength(2);
  const select = screen.getByRole('button', { name: 'Select Station #9' });
  const cells = within(select.closest('tr')).getAllByRole('cell');
  expect(cells[0]).toContainElement(select);
  expect(cells[1]).toHaveTextContent('9');
  await user.click(select);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Document')).toBeVisible();
  expect(within(dialog).getByText('Point')).toBeVisible();
  expect(dialog).toHaveTextContent('#123');
  expect(dialog).toHaveTextContent(data.title);
  expect(dialog).toHaveTextContent('Station #9');
  const { mutate } = useLinkDocumentsToPoint();
  expect(mutate).not.toHaveBeenCalled();
  await user.click(screen.getByTestId('confirm-point-association'));
  expect(mutate).toHaveBeenCalledWith(
    { pointId: 9, documents: [data] },
    expect.objectContaining({ onSuccess: expect.any(Function) })
  );
});

it('shows a rejected point link inside the dialog and clears it on dismissal', async () => {
  const user = userEvent.setup();
  useDocument.mockReturnValue({
    data: { ...document, point: null },
    isPending: false
  });
  const useRejectedLink = () => {
    const [error, setError] = useState(null);
    return {
      mutate: () => setError({ status: 409, message: 'Point already linked' }),
      isPending: false,
      error,
      reset: () => setError(null)
    };
  };
  useLinkDocumentsToPoint.mockImplementation(useRejectedLink);
  renderPage();
  expect(useLinkDocumentsToPoint).toHaveBeenCalledWith({
    errorPresentation: 'inline'
  });
  await selectAssociation(user, 'Associate to a point');
  await user.click(screen.getByRole('button', { name: 'Select Station #8' }));
  await user.click(screen.getByTestId('confirm-point-association'));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('alert')).toHaveTextContent('Point already linked');
  await user.click(dialog.getByRole('button', { name: 'Cancel' }));
  await user.click(screen.getByRole('button', { name: 'Select Station #9' }));
  expect(within(screen.getByRole('dialog')).queryByRole('alert')).toBeNull();
});

it('discards the selected point when switching searches or cancelling', async () => {
  const user = userEvent.setup();
  useDocument.mockReturnValue({
    data: { ...document, point: null },
    isPending: false
  });
  renderPage();
  await selectAssociation(user, 'Associate to a point');
  const search = within(screen.getByTestId('points-search')).getByRole(
    'textbox'
  );
  await user.type(search, 'Station');
  await user.click(screen.getByRole('button', { name: 'Select Station #8' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })
  );
  expect(search).toHaveValue('Station');
  await selectAssociation(user, 'Associate to an entrance');
  expect(screen.queryByTestId('confirm-point-association')).toBeNull();
  await selectAssociation(user, 'Associate to a point');
  expect(
    within(screen.getByTestId('points-search')).getByRole('textbox')
  ).toHaveValue('');
  await user.click(screen.getByTestId('associate-entrances-button'));
  expect(screen.queryByTestId('points-search')).toBeNull();
  expect(useLinkDocumentsToPoint().mutate).not.toHaveBeenCalled();
});

it.each(['anonymous', 'deleted', 'preview', 'hidden actions'])(
  'hides association controls for %s',
  mode => {
    if (mode === 'anonymous') usePermissions.mockReturnValue({ isAuth: false });
    useDocument.mockReturnValue({
      data: { ...document, point: null, isDeleted: mode === 'deleted' },
      isPending: false
    });
    renderPage(mode === 'hidden actions', mode === 'preview');
    expect(screen.queryByTestId('association-options')).toBeNull();
    expect(screen.queryByTestId('associate-entrances-button')).toBeNull();
  }
);

it('keeps already linked targets visible and disabled in the menu', async () => {
  const user = userEvent.setup();
  renderPage();
  expect(screen.getByTestId('associate-entrances-button')).toBeEnabled();
  await user.click(screen.getByTestId('association-options'));
  expect(
    screen.getByRole('menuitem', { name: 'Associate to a point' })
  ).toHaveAttribute('aria-disabled', 'true');
  expect(
    screen.getByRole('menuitem', { name: 'Associate to a network' })
  ).toHaveAttribute('aria-disabled', 'true');
  expect(
    screen.getByRole('menuitem', { name: 'Associate to an entrance' })
  ).not.toHaveAttribute('aria-disabled', 'true');
  await user.keyboard('{Escape}');
  expect(screen.getByTestId('association-options')).toHaveFocus();
});

it('offers unlink actions for massifs, entrances, points and networks', () => {
  renderPage();
  expect(
    screen.getByRole('heading', { level: 1, name: /Cave survey$/ })
  ).toBeVisible();

  expect(screen.getByRole('link', { name: /Survey network/ })).toHaveAttribute(
    'href',
    '/ui/caves/7'
  );
  expect(
    screen.getByRole('button', { name: 'unlink Survey network' })
  ).toBeEnabled();
  expect(screen.getByRole('button', { name: 'unlink Vercors' })).toBeEnabled();
  expect(
    screen.getByRole('button', { name: 'unlink Survey entrance' })
  ).toBeEnabled();
  expect(
    screen.getByRole('button', { name: 'unlink Underground station' })
  ).toBeEnabled();
  expect(screen.getAllByRole('button', { name: /^unlink / })).toHaveLength(4);
});

it('renders the document title as a smaller heading when embedded in the moderation result', () => {
  renderPage(false, true);
  expect(
    screen.getByRole('heading', { level: 3, name: 'Cave survey' })
  ).toBeVisible();
  expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /^unlink / })
  ).not.toBeInTheDocument();
});

it.each([
  [
    'Vercors',
    useUnlinkDocumentToMassif,
    useUnlinkDocumentToEntrance,
    'massifId'
  ],
  [
    'Survey network',
    useUnlinkDocumentToCave,
    useUnlinkDocumentToEntrance,
    'caveId'
  ],
  [
    'Survey entrance',
    useUnlinkDocumentToEntrance,
    useUnlinkDocumentToMassif,
    'entranceId'
  ],
  [
    'Underground station',
    useUnlinkDocumentFromPoint,
    useUnlinkDocumentToEntrance,
    'pointId'
  ]
])(
  'unlinks %s through its own mutation after confirmation',
  async (name, expectedHook, otherHook, idKey) => {
    const user = userEvent.setup();
    const expectedMutation = expectedHook().mutateAsync;
    const otherMutation = otherHook().mutateAsync;
    renderPage();

    await user.click(screen.getByRole('button', { name: `unlink ${name}` }));
    const dialog = screen.getByRole('dialog', { name: 'Unlink' });
    expect(dialog).toHaveTextContent(
      `Are you sure you want to unlink ${name}?`
    );
    expect(expectedMutation).not.toHaveBeenCalled();
    expect(otherMutation).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Unlink' }));

    expect(expectedMutation).toHaveBeenCalledExactlyOnceWith({
      [idKey]: 7,
      documentId: document.id
    });
    expect(otherMutation).not.toHaveBeenCalled();
    [
      useUnlinkDocumentToEntrance,
      useUnlinkDocumentToCave,
      useUnlinkDocumentToMassif,
      useUnlinkDocumentFromPoint
    ]
      .filter(hook => hook !== expectedHook)
      .forEach(hook => expect(hook().mutateAsync).not.toHaveBeenCalled());
  }
);

it('disables unlink actions while a point dissociation is pending', () => {
  useUnlinkDocumentFromPoint.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: true
  });
  renderPage();
  screen.getAllByRole('button', { name: /^unlink / }).forEach(button => {
    expect(button).toBeDisabled();
  });
});

it.each([
  ['deleted document', true, false, false],
  ['hidden actions', false, true, false],
  ['moderation preview', false, false, true]
])(
  'does not offer point dissociation in a %s',
  (_context, isDeleted, hideActions, isPreview) => {
    useDocument.mockReturnValue({
      data: { ...document, isDeleted },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage(hideActions, isPreview);
    expect(
      screen.queryByRole('button', { name: 'unlink Underground station' })
    ).not.toBeInTheDocument();
  }
);

it.each([
  [
    'pending',
    'Awaiting validation',
    'This document is awaiting validation by a moderator.',
    'document-validation-pending-icon'
  ],
  [
    'modificationPending',
    'Awaiting re-validation',
    'A moderator must validate the last modification of this document.',
    'document-validation-modification-pending-icon'
  ]
])(
  'shows a single pending notice and its status icon for %s',
  (validationStatus, title, text, icon) => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        isValidated: false,
        dateValidation: null,
        validationStatus,
        validator: { id: 9, nickname: 'Moderator' }
      },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    const notice = screen.getByRole('alert');
    expect(within(notice).getByText(title)).toBeVisible();
    expect(notice).toHaveTextContent(text);
    expect(within(notice).getByTestId(icon)).toBeVisible();
    expect(
      within(notice).getByRole('link', { name: 'Document validation' })
    ).toHaveAttribute('href', '/ui/documents/validation');
    expect(
      screen.queryByTestId('document-validation-badge')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('This document has been rejected.')
    ).not.toBeInTheDocument();
  }
);

it.each(['pending', 'modificationPending', 'rejected'])(
  'shows the same moderation message for %s to signed-in and anonymous readers',
  validationStatus => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        validationStatus,
        validatorComment: 'Wrong entrance',
        dateValidation: '2026-10-18T12:00:00Z'
      },
      isPending: false,
      refetch: vi.fn()
    });
    usePermissions.mockReturnValue({ isAuth: true, isModerator: false });
    const signedIn = renderPage();
    const signedInNotice = screen.getByTestId('document-moderation-notice');
    const message = signedInNotice.textContent;
    expect(message).not.toBe('');
    expect(
      within(signedInNotice).queryByRole('link', {
        name: 'Document validation'
      })
    ).not.toBeInTheDocument();
    signedIn.unmount();

    usePermissions.mockReturnValue({ isAuth: false, isModerator: false });
    renderPage();
    expect(screen.getByTestId('document-moderation-notice').textContent).toBe(
      message
    );
  }
);

it.each(['pending', 'modificationPending', 'rejected'])(
  'omits moderation status from the preview for %s',
  validationStatus => {
    useDocument.mockReturnValue({
      data: { ...document, validationStatus },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage(false, true);
    expect(screen.getByTestId('document-preview-sections')).toBeVisible();
    expect(
      screen.queryByTestId('document-moderation-notice')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('document-validation-badge')
    ).not.toBeInTheDocument();
  }
);

it.each([undefined, 'invalid'])(
  'shows an explicit refusal without formatting an unavailable date (%s)',
  dateValidation => {
    useDocument.mockReturnValue({
      data: { ...document, validationStatus: 'rejected', dateValidation },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'This document has been rejected.'
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('Decision on');
  }
);

it('shows the refusal, plain-text reason and localized decision date', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      isValidated: false,
      validationStatus: 'rejected',
      dateValidation: '2026-10-18T12:00:00Z',
      validatorComment: '<b>Wrong entrance</b>\nPlease check the location.'
    },
    isPending: false,
    refetch: vi.fn()
  });
  renderPage();
  const notice = screen.getByRole('alert');
  expect(notice).toHaveTextContent('This document has been rejected.');
  expect(
    within(notice).getByTestId('document-validation-rejected-icon')
  ).toBeVisible();
  expect(notice).toHaveTextContent('Reason: <b>Wrong entrance</b>');
  expect(notice).toHaveTextContent('Decision on October 18, 2026');
  expect(
    within(notice).queryByRole('link', { name: 'Document validation' })
  ).not.toBeInTheDocument();
  expect(notice.querySelector('b')).toBeNull();
  expect(notice).not.toHaveTextContent('awaiting validation');
  expect(notice).not.toHaveTextContent('A moderator must validate');
});

it('shows a refusal without an empty reason when no comment is available', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      isValidated: false,
      validationStatus: 'rejected',
      dateValidation: '2026-10-18T12:00:00Z',
      validatorComment: '   '
    },
    isPending: false,
    refetch: vi.fn()
  });
  renderPage();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This document has been rejected.'
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent('Reason:');
});

it.each([
  [
    'accepted version after a refused modification',
    {
      isValidated: true,
      validationStatus: 'validated',
      dateValidation: '2026-10-18T12:00:00Z',
      validatorComment: 'No'
    }
  ],
  ['missing decision date', { isValidated: false }],
  ['invalid decision date', { isValidated: false, dateValidation: 'invalid' }],
  ['missing validation flag', { isValidated: undefined, dateValidation: null }],
  [
    'deleted document',
    { isValidated: false, dateValidation: null, isDeleted: true }
  ]
])('does not invent a pending or refused state for %s', (_label, state) => {
  useDocument.mockReturnValue({
    data: { ...document, ...state },
    isPending: false,
    refetch: vi.fn()
  });
  renderPage();
  expect(
    screen.queryByTestId('document-moderation-notice')
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/A moderator must validate/)
  ).not.toBeInTheDocument();
});

it('preserves the full refusal notice when the moderator actions are hidden', () => {
  useDocument.mockReturnValue({
    data: {
      ...document,
      validationStatus: 'rejected',
      dateValidation: '2026-10-18T12:00:00Z',
      validatorComment: 'Wrong entrance'
    },
    isPending: false,
    refetch: vi.fn()
  });
  renderPage(true);
  const notice = screen.getByTestId('document-moderation-notice');
  expect(notice).toHaveTextContent('This document has been rejected.');
  expect(notice).toHaveTextContent('Reason: Wrong entrance');
  expect(notice).toHaveTextContent('Decision on October 18, 2026');
  expect(
    within(notice).queryByRole('link', { name: 'Document validation' })
  ).not.toBeInTheDocument();
});

it.each([true, false])(
  'hides all unlink actions for a non-moderator (authenticated: %s)',
  isAuth => {
    usePermissions.mockReturnValue({ isAuth, isModerator: false });
    renderPage();

    expect(screen.getByRole('link', { name: /Vercors/ })).toBeVisible();
    expect(screen.getByRole('link', { name: /Survey network/ })).toBeVisible();
    expect(screen.getByRole('link', { name: /Survey entrance/ })).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /^unlink / })
    ).not.toBeInTheDocument();
    expect(useUnlinkDocumentToEntrance().mutateAsync).not.toHaveBeenCalled();
    expect(useUnlinkDocumentToMassif().mutateAsync).not.toHaveBeenCalled();
    expect(useUnlinkDocumentFromPoint().mutateAsync).not.toHaveBeenCalled();
  }
);
