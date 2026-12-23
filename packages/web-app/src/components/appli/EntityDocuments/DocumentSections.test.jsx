import { fireEvent, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import renderWithProviders from '@/test/renderWithProviders';
import copyToClipboard from '@/utils/clipboard';
import messages from '@/../public/lang/en.json';
import DocumentSections from './DocumentSections';

vi.mock('@/utils/clipboard', () => ({ default: vi.fn(async () => {}) }));

const scan = {
  id: 42,
  title: 'LiDAR scan',
  type: 'Interactive Resource',
  files: [
    { fileName: 'scan.glb', completePath: '/scan.glb' },
    { fileName: 'notes.pdf', completePath: '/notes.pdf' }
  ]
};

const renderDocuments = (documents, onUnlink, onMediaClick = vi.fn()) =>
  renderWithProviders(
    <MemoryRouter>
      <DocumentSections
        documents={documents}
        onUnlink={onUnlink}
        onMediaClick={onMediaClick}
        onExplore={vi.fn()}
      />
    </MemoryRouter>,
    { messages }
  );

const drawing = {
  id: 11,
  title: 'Cave survey',
  type: 'Topographic Drawing',
  files: [
    { fileName: 'plan.svg', completePath: '/plan.svg' },
    { fileName: 'section.svg', completePath: '/section.svg' }
  ]
};

it('shows a single plan and section together without a badge', () => {
  renderDocuments([drawing]);
  expect(screen.getByRole('button', { name: 'plan.svg' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'section.svg' })).toBeVisible();
  expect(screen.queryByTestId('topography-thumbnail-badge')).toBeNull();
});

it.each([
  ['Report', 'Bibliography'],
  ['Dataset', 'Other documents']
])(
  'keeps focus in the %s list when showing and hiding more entries',
  (type, title) => {
    const documents = Array.from({ length: 12 }, (_, i) => ({
      id: 20 + i,
      title: `Survey ${i + 1}`,
      type,
      datePublication: String(2024 - i),
      files: []
    }));
    renderDocuments(documents);
    const toggle = screen.getByRole('button', {
      name: `Show more (+2) — ${title}`
    });
    const list = document.getElementById(toggle.getAttribute('aria-controls'));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(within(list).getAllByRole('link')).toHaveLength(10);
    fireEvent.click(toggle);
    expect(within(list).getAllByRole('link')[10]).toHaveFocus();
    expect(toggle).toHaveAccessibleName(`Show less — ${title}`);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(within(list).getAllByRole('link')).toHaveLength(10);
  }
);

it('counts only viewable sheets per survey and keeps attachments available', () => {
  renderDocuments([
    {
      ...drawing,
      files: [
        { fileName: 'notes.pdf', completePath: '/notes.pdf' },
        { fileName: 'survey.tro', completePath: '/survey.tro' },
        ...drawing.files,
        {
          fileName: 'draft.svg',
          completePath: '/draft.svg',
          isValidated: false
        }
      ]
    },
    {
      ...drawing,
      id: 12,
      title: 'Older survey',
      files: [{ fileName: 'old.svg', completePath: '/old.svg' }]
    }
  ]);
  const pdf = screen.getByRole('link', { name: 'notes.pdf' });
  expect(pdf).toHaveAccessibleDescription('3 sheets');
  expect(within(pdf).getByTestId('PictureAsPdfIcon')).toBeVisible();
  expect(within(pdf).queryByRole('img')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Download notes.pdf' })
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'plan.svg' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'section.svg' })).toBeNull();
  expect(screen.getByRole('button', { name: 'old.svg' })).not.toHaveAttribute(
    'aria-describedby'
  );
  expect(screen.getByRole('link', { name: 'survey.tro' })).toBeVisible();
  expect(
    screen.getByRole('button', { name: /Download.*survey.tro/ })
  ).toBeVisible();
});

it('keeps mixed model documents in the gallery without unlink controls', () => {
  renderDocuments([scan], vi.fn());
  expect(screen.queryByText('Other documents')).not.toBeInTheDocument();
  expect(screen.queryByText('notes.pdf')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'scan.glb' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Manage documents' })).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Unlink this document' })
  ).toBeNull();
});

it('opens an image with its source document ID for moderator actions', () => {
  const onMediaClick = vi.fn();
  const photo = {
    id: 33,
    type: 'Image',
    title: 'Entrance',
    files: [{ fileName: 'entrance.jpg', completePath: '/entrance.jpg' }]
  };
  renderDocuments([photo], vi.fn(), onMediaClick);
  expect(screen.queryByRole('button', { name: 'Manage documents' })).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Unlink this document' })
  ).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'entrance.jpg' }));
  expect(onMediaClick).toHaveBeenCalledWith(
    [expect.objectContaining({ documentId: photo.id })],
    0
  );
});

it('keeps unrelated documents and protects inherited models', () => {
  renderDocuments(
    [
      { ...scan, isLinkedToCave: true },
      { id: 43, title: 'Other survey', type: 'Dataset', files: [scan.files[1]] }
    ],
    vi.fn()
  );
  expect(screen.getByRole('button', { name: 'scan.glb' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Other survey' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'notes.pdf' })).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Manage documents' })
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Unlink this document' })
  ).toBeVisible();
});

it('keeps a mixed image document in the gallery alone', () => {
  renderDocuments([
    {
      id: 33,
      type: 'Image',
      title: 'Plans',
      files: [
        { fileName: 'plan.jpg', completePath: '/plan.jpg' },
        { fileName: 'section.jpg', completePath: '/section.jpg' },
        {
          fileName: 'draft.jpg',
          completePath: '/draft.jpg',
          isValidated: false
        },
        scan.files[1]
      ]
    }
  ]);
  expect(screen.getByRole('heading', { name: /Gallery/ })).toHaveTextContent(
    '2'
  );
  expect(
    screen.queryByRole('heading', { name: /Other documents/ })
  ).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'plan.jpg' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'section.jpg' })).toBeVisible();
  expect(screen.queryByText('notes.pdf')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'draft.jpg' })
  ).not.toBeInTheDocument();
});

it('keeps the first measured ratio when Firefox rounds responsive image sizes', () => {
  renderDocuments([
    {
      id: 20,
      type: 'Image',
      title: 'Photos',
      files: [
        { fileName: 'portrait.jpg', completePath: '/portrait.jpg' },
        { fileName: 'landscape.jpg', completePath: '/landscape.jpg' }
      ]
    }
  ]);
  const image = screen.getByAltText('portrait.jpg');
  const card = image.closest('button').parentElement;
  const loadAt = (width, height) => {
    Object.defineProperties(image, {
      naturalWidth: { configurable: true, value: width },
      naturalHeight: { configurable: true, value: height }
    });
    fireEvent.load(image);
  };
  loadAt(192, 256);
  expect(getComputedStyle(card).flexGrow).toBe('0.75');
  loadAt(193, 258);
  expect(getComputedStyle(card).flexGrow).toBe('0.75');
});

it('opens only the selected map document in the shared gallery', () => {
  const onMediaClick = vi.fn();
  renderDocuments(
    [
      {
        id: 20,
        type: 'Image',
        title: 'Sketch',
        files: [
          { fileName: 'photo.jpg', completePath: '/photo.jpg' },
          { fileName: 'sketch.SVG', completePath: '/sketch.svg' }
        ]
      },
      {
        id: 21,
        type: 'Map',
        title: 'Location map',
        description: 'Route to the entrance',
        files: [
          {
            fileName: 'overview.png',
            completePath: '/overview.png',
            description: 'Overview of the valley'
          },
          { fileName: 'notes.pdf', completePath: '/notes.pdf' },
          {
            fileName: 'map.svg',
            completePath: '/map.svg',
            thumbnails: { small: '/map.webp' }
          }
        ]
      }
    ],
    undefined,
    onMediaClick
  );
  const gallery = within(screen.getByTestId('document-gallery'));
  expect(gallery.getAllByRole('button')).toHaveLength(2);
  expect(gallery.getByAltText('sketch.SVG')).toHaveAttribute(
    'src',
    '/sketch.svg'
  );
  expect(gallery.queryByAltText('map.svg')).toBeNull();
  expect(screen.getAllByAltText('sketch.SVG')).toHaveLength(1);
  const map = screen.getByAltText('map.svg');
  expect(map).toHaveAttribute('src', '/map.webp');
  expect(map).toHaveStyle({ objectFit: 'contain' });
  fireEvent.click(map);
  expect(onMediaClick).toHaveBeenCalledWith(
    [
      expect.objectContaining({
        fileName: 'overview.png',
        description: 'Overview of the valley'
      }),
      expect.objectContaining({
        fileName: 'map.svg',
        documentId: 21,
        documentType: 'Map',
        documentTitle: 'Location map',
        description: 'Route to the entrance'
      })
    ],
    1
  );
  expect(screen.queryByTestId('topography-map')).toBeNull();
});

it('identifies data formats, links to the original files and plays audio only on demand', () => {
  renderDocuments([
    {
      id: 1,
      type: 'Topographic Data',
      title: 'Survey data',
      files: [{ fileName: 'survey.tro', completePath: '/survey.tro' }]
    },
    {
      id: 2,
      type: 'Sound',
      title: 'Underground river',
      files: [{ fileName: 'river.mp3', completePath: '/river.mp3' }]
    },
    {
      id: 3,
      type: 'Service',
      title: 'Catalogue',
      identifierType: 'URL',
      identifier: 'https://example.org/catalogue'
    }
  ]);
  expect(screen.getByRole('img', { name: 'Topographic Data' })).toBeVisible();
  expect(screen.getByText('TRO')).toBeVisible();
  expect(screen.getByRole('link', { name: 'survey.tro' })).toHaveAttribute(
    'href',
    '/survey.tro'
  );
  expect(screen.getByRole('link', { name: 'example.org' })).toHaveAttribute(
    'href',
    'https://example.org/catalogue'
  );
  const audio = screen.getByLabelText('river.mp3', { selector: 'audio' });
  expect(audio).toHaveAttribute('controls');
  expect(audio).toHaveAttribute('preload', 'none');
});

it('omits the year, authors and cave label from other documents while protecting inherited links', () => {
  renderDocuments(
    [
      {
        id: 58,
        title: 'Water levels',
        type: 'Dataset',
        datePublication: '2019-03-01',
        description: 'Readings at the cave entrance.',
        authors: [{ nickname: 'Survey team' }],
        isLinkedToCave: true,
        files: [{ fileName: 'levels.csv', completePath: '/levels.csv' }]
      }
    ],
    vi.fn()
  );
  expect(
    screen.queryByText(/Survey team|Linked to the cave/)
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/2019/)).not.toBeInTheDocument();
  expect(screen.getByText('Readings at the cave entrance.')).toBeVisible();
  expect(screen.getByText('CSV')).toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Unlink this document' })
  ).not.toBeInTheDocument();
});

const article = {
  id: 8,
  title: 'Underground rivers',
  type: 'Article',
  authors: [{ nickname: 'Ada' }],
  parent: {
    datePublication: '2022',
    parent: { title: 'Caving Review' },
    issue: 'n°42',
    files: [scan.files[1]]
  },
  pages: '5-8',
  description: 'A short abstract.'
};

it('shows only direct availability and keeps the summary independent of navigation', () => {
  renderDocuments([
    article,
    {
      id: 9,
      type: 'Book',
      title: 'Book',
      identifierType: 'URL',
      identifier: 'https://example.org/book.pdf',
      files: [scan.files[1]]
    },
    {
      id: 10,
      type: 'Text',
      title: 'Draft',
      identifierType: 'DOI',
      identifier: 'https://example.org/doi',
      files: [{ ...scan.files[1], isValidated: false }]
    }
  ]);
  expect(screen.getAllByRole('img', { name: 'File available' })).toHaveLength(
    1
  );
  expect(screen.getAllByRole('img', { name: 'Identifier URL' })).toHaveLength(
    1
  );
  const [row] = screen.getAllByRole('article');
  expect(row).toHaveTextContent('Ada. Caving Review, n°42, p. 5–8.');
  expect(within(row).getByRole('img', { name: 'Article' })).toBeVisible();
  expect(within(row).getByRole('link')).toHaveTextContent(article.title);
  expect(screen.getAllByRole('link')).toHaveLength(3);
  const summary = within(row).getByRole('button');
  expect(summary).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(summary);
  expect(screen.getByText(article.description)).toBeVisible();
  fireEvent.click(summary);
  expect(screen.queryByText(article.description)).not.toBeInTheDocument();
});

it('copies the complete sorted bibliography including hidden and title-only entries', async () => {
  const documents = Array.from({ length: 10 }, (_, i) => ({
    id: 20 + i,
    title: `Survey ${i}`,
    type: 'Report',
    datePublication: String(2000 + i)
  }));
  renderDocuments([{ id: 99, type: 'Text', title: 'Notes' }, ...documents]);
  expect(
    screen.getByRole('heading', { name: /Bibliography/ })
  ).toHaveTextContent('11');
  expect(
    screen.getByRole('link', { name: 'Notes', hidden: true })
  ).not.toBeVisible();
  expect(
    screen.queryByRole('button', { name: 'Copy reference' })
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Copy bibliography' }));
  expect(copyToClipboard).toHaveBeenCalledWith(
    [
      ...documents
        .reverse()
        .map(doc => `${doc.title}. ${doc.datePublication}.`),
      'Notes'
    ].join('\n')
  );
  expect(
    await screen.findByRole('button', { name: 'Bibliography copied' })
  ).toBeVisible();
});

it('allows copying even a single bare reference', async () => {
  renderDocuments([{ id: 3, type: 'Text', title: 'Field notes' }]);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Copy bibliography' }));
  expect(copyToClipboard).toHaveBeenCalledWith('Field notes');
  expect(
    await screen.findByRole('button', { name: 'Bibliography copied' })
  ).toBeVisible();
});

it('asks for confirmation before unlinking a publication and protects inherited ones', async () => {
  const onUnlink = vi.fn();
  renderDocuments(
    [article, { ...article, id: 9, isLinkedToCave: true }],
    onUnlink
  );
  fireEvent.click(screen.getByRole('button', { name: 'Unlink this document' }));
  expect(onUnlink).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: 'Yes' }));
  expect(onUnlink).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ id: 8 })
  );
});
