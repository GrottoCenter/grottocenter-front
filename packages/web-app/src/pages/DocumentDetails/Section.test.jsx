import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';

import messages from '@/../public/lang/en.json';
import { DetailItem, DetailsList, FilesSection } from './Section';

// Section also owns all document previews. Mock the MUI icon barrel so this
// focused layout test does not make Vitest open the package's thousands of icon
// modules on Windows, where that can exceed the per-process file handle limit.
vi.mock('@mui/icons-material', () => {
  const MockIcon = () => null;
  return {
    Article: MockIcon,
    ChevronLeft: MockIcon,
    ChevronRight: MockIcon,
    Description: MockIcon,
    EventAvailable: MockIcon,
    Image: MockIcon,
    InsertDriveFile: MockIcon,
    PictureAsPdf: MockIcon,
    PlayArrow: MockIcon,
    ThreeSixty: MockIcon,
    TableChart: MockIcon,
    ZoomIn: MockIcon,
    ZoomOut: MockIcon
  };
});

it('shows extension badges beside filenames without a dedicated icon', () => {
  const names = ['readings.CsV', 'sensor.profile.json', 'data.xlsx', 'README'];
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          files={names.map(fileName => ({
            fileName,
            completePath: `/${fileName}`
          }))}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  expect(screen.getByText('CSV')).toBeVisible();
  expect(screen.getByText('JSON')).toBeVisible();
  expect(screen.queryByText('XLSX')).not.toBeInTheDocument();
  names.forEach(name => {
    expect(screen.getByRole('link', { name })).toHaveAttribute(
      'href',
      `/${name}`
    );
  });
});

vi.mock('@/components/common/Maps/TopographyViewer', () => ({
  default: ({ sheets, initialIndex, initialPointId }) => (
    <output data-point={initialPointId}>
      {sheets[initialIndex].title} · {sheets[initialIndex].file.fileName} ·{' '}
      {initialIndex + 1}/{sheets.length}
    </output>
  )
}));

it('opens the exact drawing and point requested by a link from the point page', () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter initialEntries={['/ui/documents/35?file=7&point=12']}>
        <FilesSection
          documentId={35}
          topographyTitle="Survey"
          files={[
            { id: 2, fileName: 'Plan.jpg', completePath: '/plan.jpg' },
            { id: 7, fileName: 'Section.svg', completePath: '/section.svg' }
          ]}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  expect(screen.getByText('Survey · Section.svg · 2/2')).toHaveAttribute(
    'data-point',
    '12'
  );
});

it('shows the PDF thumbnail alongside images and opens one sheet for the original', () => {
  const url = 'https://example.org/Plan.PDF';
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          topographyTitle="Survey"
          externalPdfUrl={url}
          files={[
            { fileName: 'Profile.svg', completePath: '/profile.svg' },
            {
              fileName: 'Plan.PDF',
              completePath: url,
              thumbnails: { small: '/plan-first-page.webp' }
            }
          ]}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  const link = screen.getByRole('link', { name: 'Plan.PDF' });
  expect(link).toHaveAttribute('href', url);
  expect(link).toHaveAttribute('aria-haspopup', 'dialog');
  expect(link).toHaveAccessibleDescription('Open PDF');
  expect(screen.getByTestId('topography-pdf-badge')).toHaveTextContent('PDF');
  expect(screen.getByAltText('Plan.PDF')).toHaveAttribute(
    'src',
    '/plan-first-page.webp'
  );
  expect(screen.getByAltText('Plan.PDF')).toHaveStyle({
    backgroundColor: 'rgb(255, 255, 255)'
  });
  expect(document.querySelector('object, canvas')).toBeNull();
  fireEvent.click(link);
  expect(screen.getByText('Survey · Plan.PDF · 2/2')).toBeVisible();
});

it('falls back to a compact file row after a thumbnail error and tries a replacement URL', () => {
  const file = {
    fileName: 'Plan.pdf',
    completePath: 'https://example.org/plan.pdf'
  };
  const section = thumbnailUrl => (
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          topographyTitle="Survey"
          files={[{ ...file, thumbnails: { small: thumbnailUrl } }]}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  const { rerender } = render(section('/broken.webp'));
  fireEvent.error(screen.getByAltText(file.fileName));
  expect(screen.queryByAltText(file.fileName)).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Download Plan.pdf' })
  ).toBeVisible();
  expect(screen.getByRole('link', { name: file.fileName })).toHaveAttribute(
    'href',
    file.completePath
  );
  rerender(section('/regenerated.webp'));
  expect(screen.getByAltText(file.fileName)).toHaveAttribute(
    'src',
    '/regenerated.webp'
  );
});

it('opens a linked PDF on a survey without attached files', () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          topographyTitle="External"
          externalPdfUrl="https://example.org/Plan.pdf#page=2"
        />
      </MemoryRouter>
    </IntlProvider>
  );
  expect(screen.queryByAltText('Plan.pdf')).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Download Plan.pdf' })
  ).toBeVisible();
  fireEvent.click(screen.getByRole('link', { name: 'Plan.pdf' }));
  expect(screen.getByText('External · Plan.pdf · 1/1')).toBeVisible();
});

it('opens a drawing without a thumbnail alongside the other sheets on its document', async () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          topographyTitle="Survey"
          files={[
            {
              fileName: 'Survey.jpg',
              completePath: '/survey.jpg',
              thumbnails: { small: '/thumb.jpg' }
            },
            {
              fileName: 'Scan.png',
              completePath: '/scan.png',
              isValidated: false
            },
            { fileName: 'notes.txt', completePath: '/notes.txt' }
          ]}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  expect(screen.getByRole('button', { name: 'Survey.jpg' })).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: /Open topography · Scan.png/ })
  );
  expect(await screen.findByText('Survey · Scan.png · 2/2')).toBeVisible();
});

it('previews SVG drawings directly when no thumbnail exists and opens the selected sheet', async () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <FilesSection
          topographyTitle="Survey"
          files={[
            { fileName: 'Plan.SVG', completePath: '/plan.svg', thumbnails: {} },
            {
              fileName: 'Survey.svg',
              completePath: '/survey.svg',
              thumbnails: { small: '/thumb.webp' }
            }
          ]}
        />
      </MemoryRouter>
    </IntlProvider>
  );
  const preview = screen.getByAltText('Plan.SVG');
  expect(preview).toHaveAttribute('src', '/plan.svg');
  expect(preview).toHaveAttribute('loading', 'lazy');
  expect(screen.getByAltText('Survey.svg')).toHaveAttribute(
    'src',
    '/thumb.webp'
  );
  fireEvent.click(preview);
  expect(await screen.findByText('Survey · Plan.SVG · 1/2')).toBeVisible();
});

describe('GLB attachment thumbnails', () => {
  const source = 'https://models.example.org/scan.glb';
  const large = 'https://models.example.org/large.webp';
  const medium = 'https://models.example.org/medium.webp';
  const small = 'https://models.example.org/small.webp';

  it.each([
    ['large', { large, medium, small }, large],
    ['medium', { large: null, medium, small }, medium],
    ['small', { large: null, medium: null, small }, small],
    ['missing', null, null],
    ['empty', { large: null, medium: null, small: null }, null]
  ])(
    'uses the %s variant without loading the original as an image',
    (_name, thumbnails, expected) => {
      render(
        <IntlProvider locale="en" messages={messages}>
          <MemoryRouter>
            <FilesSection
              files={[
                {
                  fileName: 'scan.GLB',
                  completePath: source,
                  thumbnails
                }
              ]}
            />
          </MemoryRouter>
        </IntlProvider>
      );
      const thumbnail = screen.getByRole('button', { name: 'scan.GLB' });
      expect(thumbnail).toHaveAccessibleDescription('View in 3D');
      expect(thumbnail).toContainElement(
        screen.getByTestId('model-thumbnail-badge')
      );
      expect(screen.queryByTestId('model-preview')).toBeNull();
      const poster = thumbnail.querySelector('img');
      if (expected) {
        expect(poster).toHaveAttribute('src', small);
        expect(poster.getAttribute('srcset')).toContain(expected);
        expect(poster.getAttribute('srcset')).not.toContain(source);
      } else {
        expect(poster).not.toBeInTheDocument();
      }
      expect(screen.getByRole('link', { name: 'scan.GLB' })).toHaveAttribute(
        'href',
        source
      );
      expect(screen.getByRole('link', { name: 'scan.GLB' })).toHaveAttribute(
        'target',
        '_blank'
      );
      expect(
        screen.getByRole('link', { name: 'scan.GLB' })
      ).not.toHaveAttribute('download');
      expect(screen.queryByTestId('model-viewer')).not.toBeInTheDocument();
      fireEvent.click(thumbnail);
      expect(screen.getByRole('dialog')).toBeVisible();
      if (expected) {
        expect(screen.getByTestId('model-preview-poster')).toHaveAttribute(
          'src',
          expected
        );
      }
      expect(screen.queryByTestId('model-viewer')).toBeNull();
      expect(
        screen.getByRole('button', { name: 'View in 3D' })
      ).toHaveAccessibleDescription(
        'The original uses more memory and may cause your browser to reload the page.'
      );
    }
  );

  it.each([
    ['the original fits the preview budget', source],
    ['a lighter version is available', 'https://models.example.org/light.glb']
  ])(
    'offers the API preview with no HD control before display when %s',
    (_name, modelPreviewUrl) => {
      render(
        <IntlProvider locale="en" messages={messages}>
          <MemoryRouter>
            <FilesSection
              files={[
                { fileName: 'scan.GLB', completePath: source, modelPreviewUrl }
              ]}
            />
          </MemoryRouter>
        </IntlProvider>
      );
      expect(screen.getByRole('button', { name: 'scan.GLB' })).toBeEnabled();
      expect(screen.getByRole('link', { name: 'scan.GLB' })).toHaveAttribute(
        'href',
        source
      );
      expect(screen.queryByTestId('model-viewer')).not.toBeInTheDocument();
      expect(screen.queryByTestId('model-preview-original')).toBeNull();
    }
  );
});

describe('Video attachments', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each([
    ['MP4', '/poster.webp'],
    ['webm', '/poster.webp'],
    ['ogv', '/poster.webp'],
    ['avi', '/poster.webp'],
    ['MPEG', undefined]
  ])(
    'opens %s on demand and provides the original on playback error',
    (extension, poster) => {
      const source = `https://videos.example.org/cave.${extension}`;
      render(
        <IntlProvider locale="en" messages={messages}>
          <MemoryRouter>
            <FilesSection
              files={[
                {
                  fileName: `cave.${extension}`,
                  completePath: source,
                  thumbnails: { medium: poster }
                }
              ]}
            />
          </MemoryRouter>
        </IntlProvider>
      );
      expect(screen.queryByTestId('video-preview')).not.toBeInTheDocument();
      const tile = screen.getByRole('button', {
        name: `Play video: cave.${extension}`
      });
      if (poster) {
        expect(screen.getByAltText(`cave.${extension}`)).toHaveAttribute(
          'src',
          poster
        );
      } else {
        expect(
          screen.queryByAltText(`cave.${extension}`)
        ).not.toBeInTheDocument();
      }
      expect(
        screen.getByRole('link', { name: `cave.${extension}` })
      ).toHaveAttribute('href', source);
      fireEvent.click(tile);
      expect(screen.getByRole('dialog')).toBeVisible();
      const player = screen.getByTestId('video-preview');
      expect(player).toHaveAttribute('src', source);
      if (poster) expect(player).toHaveAttribute('poster', poster);
      else expect(player).not.toHaveAttribute('poster');
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
      fireEvent.error(player);
      expect(screen.getByRole('status')).toHaveTextContent(
        'This video cannot be played in your browser.'
      );
      expect(
        screen.getByRole('link', { name: 'Open the original file' })
      ).toHaveAttribute('href', source);
      expect(screen.getByRole('button', { name: 'Download' })).toBeVisible();
      expect(player).not.toHaveAttribute('src');
    }
  );
});

describe('DetailsList', () => {
  it('renders the reference and metadata as sibling sections', () => {
    render(
      <DetailsList
        title="Metadata"
        referenceTitle="Bibliographic reference"
        reference={<span>Formatted reference</span>}>
        <DetailItem label="Type" value="Article" />
      </DetailsList>
    );

    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings.map(heading => heading.textContent)).toEqual([
      'Bibliographic reference',
      'Metadata'
    ]);
    expect(headings[0]).not.toHaveClass('MuiTypography-colorSecondary');
    expect(headings[1]).not.toHaveClass('MuiTypography-colorSecondary');
    expect(headings[0].closest('section')).toHaveTextContent(
      'Formatted reference'
    );
    expect(headings[1].closest('section')).toHaveTextContent('TypeArticle');
  });
});
