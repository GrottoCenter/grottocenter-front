import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import {
  useDocument,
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
        data: String(id) === '456' ? { ...parent, license: 'CC-BY' } : data
      }));
      renderPage();

      const metadata = within(
        screen.getByRole('heading', { name: 'Metadata' }).closest('section')
      );
      expect(metadata.getByText(label)).toBeVisible();
      expect(metadata.getByRole('img', { name: data.license })).toBeVisible();
      expect(metadata.queryByText('Issue license')).toBeNull();
      expect(useDocument).not.toHaveBeenCalledWith(456);
    }
  );

  it('leaves the issue license out when the article links to its own PDF', () => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        parent,
        license: 'CC-BY-SA',
        identifier: ownUrl,
        identifierType: 'url'
      }
    });
    renderPage();
    expect(screen.getByTestId('pdf-preview')).toHaveAttribute(
      'data-src',
      ownUrl
    );
    expect(screen.queryByText('Issue license')).toBeNull();
    expect(useDocument).not.toHaveBeenCalledWith(456);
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

it('offers unlink actions for massifs, entrances and points, but not caves', () => {
  renderPage();
  expect(
    screen.getByRole('heading', { level: 1, name: /Cave survey$/ })
  ).toBeVisible();

  expect(screen.getByRole('link', { name: /Survey network/ })).toHaveAttribute(
    'href',
    '/ui/caves/7'
  );
  expect(
    screen.queryByRole('button', { name: 'unlink Survey network' })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'unlink Vercors' })).toBeEnabled();
  expect(
    screen.getByRole('button', { name: 'unlink Survey entrance' })
  ).toBeEnabled();
  expect(
    screen.getByRole('button', { name: 'unlink Underground station' })
  ).toBeEnabled();
  expect(screen.getAllByRole('button', { name: /^unlink / })).toHaveLength(3);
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
  ['pending', 'This document is awaiting validation by a moderator.'],
  [
    'modificationPending',
    messages[
      'A moderator needs to validate the last modification before being able to edit the document again.'
    ]
  ]
])(
  'shows the pending notice for the submission kind (%j)',
  (validationStatus, text) => {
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
    expect(screen.getByRole('alert')).toHaveTextContent(text);
    expect(
      screen.queryByText('This document has been rejected.')
    ).not.toBeInTheDocument();
  }
);

it.each(['pending', 'modificationPending', 'rejected'])(
  'shows the header badge %s even when actions are hidden',
  validationStatus => {
    useDocument.mockReturnValue({
      data: { ...document, validationStatus },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage(true);
    expect(screen.getByTestId('document-validation-badge')).toBeVisible();
    expect(
      screen.queryByTestId('document-moderation-notice')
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
  expect(notice).toHaveTextContent('Reason: <b>Wrong entrance</b>');
  expect(notice).toHaveTextContent('Decision on October 18, 2026');
  expect(notice.querySelector('b')).toBeNull();
  expect(notice).not.toHaveTextContent('awaiting validation');
  expect(notice).not.toHaveTextContent('A moderator needs to validate');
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
    screen.queryByText(/A moderator needs to validate/)
  ).not.toBeInTheDocument();
});

it.each([null, '2026-10-18T12:00:00Z'])(
  'hides the moderation notice when actions are hidden (decision: %s)',
  dateValidation => {
    useDocument.mockReturnValue({
      data: {
        ...document,
        isValidated: false,
        validationStatus: dateValidation ? 'rejected' : 'pending',
        dateValidation
      },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage(true);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

it.each([null, '2026-10-18T12:00:00Z'])(
  'hides the moderation notice for anonymous readers (decision: %s)',
  dateValidation => {
    usePermissions.mockReturnValue({ isAuth: false, isModerator: false });
    useDocument.mockReturnValue({
      data: {
        ...document,
        isValidated: false,
        validationStatus: dateValidation ? 'rejected' : 'pending',
        dateValidation
      },
      isPending: false,
      refetch: vi.fn()
    });
    renderPage();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }
);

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
