import {
  fireEvent,
  render,
  screen,
  waitForElementToBeRemoved
} from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import MediaLightbox from './MediaLightbox';

const messages = {
  Image: 'Image',
  'panorama.view': '360° view',
  Close: 'Close',
  Download: 'Download',
  'Hide image caption': 'Hide image caption',
  'Image {current} of {total}': 'Image {current} of {total}',
  'Loading ...': 'Loading ...',
  'Next image': 'Next image',
  'Previous image': 'Previous image',
  'Reset zoom': 'Reset zoom',
  'Show image caption': 'Show image caption'
};

const images = [
  {
    fileName: 'first.jpg',
    completePath: '/first.jpg',
    thumbnails: { large: '/thumbnails/large/first.webp' },
    description: 'First description',
    documentTitle: 'First title'
  },
  {
    fileName: 'second.jpg',
    completePath: '/second.jpg',
    thumbnails: { large: '/thumbnails/large/second.webp' },
    description: 'Second description',
    documentTitle: 'Second title'
  }
];

const viewer = (open = true) => (
  <IntlProvider locale="en" messages={messages}>
    <MediaLightbox open={open} onClose={() => {}} media={images} />
  </IntlProvider>
);

const renderLightbox = () => render(viewer());

// CSSOM can serialize a zero translation with one or two arguments.
const resetTransform = /^scale\(1\) translate\(0px(?:, 0px)?\)$/;

const loadImage = (image, width, height) => {
  Object.defineProperties(image, {
    naturalWidth: { configurable: true, value: width },
    naturalHeight: { configurable: true, value: height }
  });
  fireEvent.load(image);
};

const expectImageSize = (image, width, height) => {
  // CSSOM can serialize math functions differently. Compare the specified
  // values because container-relative sizes need browser layout to resolve.
  const expected = document.createElement('img').style;
  expected.width = width;
  expected.height = height;
  expect([expected.width, expected.height]).not.toContain('');
  expect(image.style.width).toBe(expected.width);
  expect(image.style.height).toBe(expected.height);
};

afterEach(() => vi.restoreAllMocks());

describe('MediaLightbox original images', () => {
  it('keeps the image mounted until the dialog exit transition finishes', async () => {
    const { rerender } = renderLightbox();
    const image = screen.getByTestId('lightbox-image');
    rerender(viewer(false));
    expect(image).toBeInTheDocument();
    await waitForElementToBeRemoved(image);
  });

  it('loads only the active original and keeps its source while zooming', () => {
    renderLightbox();

    const image = screen.getByRole('img', { name: 'first.jpg' });
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(image).toHaveAttribute('src', '/first.jpg');
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading ...');

    fireEvent.load(image);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(image).toHaveStyle({ opacity: '1' });

    fireEvent.wheel(image, { deltaY: -100 });
    expect(image).toHaveAttribute('src', '/first.jpg');
    expect(image.style.transform).toContain('scale(1.2)');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }));
    expect(image).toHaveAttribute('src', '/first.jpg');
    expect(image.style.transform).toContain('scale(1)');
  });

  it('shows loading for each active original when navigating', () => {
    renderLightbox();
    fireEvent.load(screen.getByRole('img', { name: 'first.jpg' }));

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    const secondImage = screen.getByRole('img', { name: 'second.jpg' });
    expect(secondImage).toHaveAttribute('src', '/second.jpg');
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(secondImage).toHaveStyle({ opacity: '0' });

    fireEvent.load(secondImage);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    fireEvent.load(screen.getByRole('img', { name: 'first.jpg' }));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('clears the loading indicator if the original fails to load', () => {
    renderLightbox();
    fireEvent.error(screen.getByRole('img', { name: 'first.jpg' }));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('resets mouse panning and zoom on navigation and an interrupted close', () => {
    const { rerender } = renderLightbox();
    const image = screen.getByTestId('lightbox-image');
    const stage = screen.getByTestId('lightbox-image-stage');
    fireEvent.wheel(image, { deltaY: -100 });
    fireEvent.mouseDown(stage, { clientX: 100, clientY: 100 });
    fireEvent.mouseMove(stage, { clientX: 160, clientY: 130 });
    expect(image.style.transform).toContain('translate(50px, 25px)');

    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByTestId('lightbox-image-stage'), {
      key: 'ArrowLeft'
    });
    const restored = screen.getByTestId('lightbox-image');
    expect(restored.style.transform).toMatch(resetTransform);
    fireEvent.mouseMove(screen.getByTestId('lightbox-image-stage'), {
      clientX: 200,
      clientY: 200
    });
    expect(restored.style.transform).toMatch(resetTransform);

    fireEvent.wheel(restored, { deltaY: -100 });
    rerender(viewer(false));
    rerender(viewer());
    expect(screen.getByTestId('lightbox-image').style.transform).toMatch(
      resetTransform
    );
  });

  it('preserves pinch zoom, touch panning and double-tap reset', () => {
    renderLightbox();
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const image = screen.getByTestId('lightbox-image');
    const stage = screen.getByTestId('lightbox-image-stage');
    fireEvent.touchStart(stage, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 100, clientY: 0 }
      ]
    });
    fireEvent.touchMove(stage, {
      touches: [
        { clientX: 0, clientY: 0 },
        { clientX: 200, clientY: 0 }
      ]
    });
    fireEvent.touchEnd(stage, { changedTouches: [{}, {}], touches: [] });
    expect(image.style.transform).toContain('scale(2)');

    fireEvent.touchStart(stage, {
      touches: [{ clientX: 100, clientY: 100 }]
    });
    fireEvent.touchMove(stage, {
      touches: [{ clientX: 140, clientY: 120 }]
    });
    expect(image.style.transform).toContain('translate(20px, 10px)');
    fireEvent.touchEnd(stage, { changedTouches: [{}], touches: [] });

    // Keep the double tap separate from the preceding drag, with stable timing.
    now.mockReturnValue(1500);
    fireEvent.touchStart(stage, {
      touches: [{ clientX: 140, clientY: 120 }]
    });
    fireEvent.touchEnd(stage, { changedTouches: [{}], touches: [] });
    now.mockReturnValue(1600);
    fireEvent.touchStart(stage, {
      touches: [{ clientX: 140, clientY: 120 }]
    });
    fireEvent.touchEnd(stage, { changedTouches: [{}], touches: [] });
    expect(image.style.transform).toMatch(resetTransform);
  });
});

describe('MediaLightbox image backing', () => {
  it('does not reuse the previous image dimensions while navigating', () => {
    renderLightbox();
    const firstImage = screen.getByTestId('lightbox-image');
    loadImage(firstImage, 800, 400);
    expect(firstImage).toHaveStyle({ backgroundColor: '#fff' });
    expectImageSize(firstImage, 'min(100cqw, 200cqh)', 'min(100cqh, 50cqw)');
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    const image = screen.getByTestId('lightbox-image');

    expect(image).toHaveAttribute('src', '/second.jpg');
    expect(image).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)' });
    loadImage(image, 400, 800);
    expect(image).toHaveStyle({ backgroundColor: '#fff' });
    expectImageSize(image, 'min(100cqw, 50cqh)', 'min(100cqh, 200cqw)');
  });
});

describe('MediaLightbox image captions', () => {
  it('links each document title to its source, independently of the filename', () => {
    render(
      <IntlProvider locale="en" messages={messages}>
        <MemoryRouter>
          <MediaLightbox
            open
            onClose={vi.fn()}
            media={images.map((image, index) => ({
              ...image,
              documentId: index + 1,
              documentType: 'Image'
            }))}
          />
        </MemoryRouter>
      </IntlProvider>
    );
    const link = screen.getByRole('link', { name: images[0].documentTitle });
    expect(link).toHaveAttribute('href', '/ui/documents/1');
    expect(link.querySelector('svg')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(
      screen.getByRole('link', { name: images[1].documentTitle })
    ).toHaveAttribute('href', '/ui/documents/2');
    fireEvent.click(screen.getByRole('button', { name: 'Hide image caption' }));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('hides the caption while keeping the image counter available', () => {
    renderLightbox();

    const hideButton = screen.getByRole('button', {
      name: 'Hide image caption'
    });
    const caption = document.getElementById(
      hideButton.getAttribute('aria-controls')
    );

    expect(hideButton).toHaveAttribute('aria-expanded', 'true');
    expect(caption).toHaveAttribute('aria-hidden', 'false');
    expect(caption).toHaveTextContent('First description');

    fireEvent.click(hideButton);

    const showButton = screen.getByRole('button', {
      name: 'Show image caption'
    });
    expect(showButton).toHaveAttribute('aria-expanded', 'false');
    expect(caption).toHaveAttribute('aria-hidden', 'true');

    const counters = screen.getAllByText('Image 1 of 2');
    expect(counters.some(counter => !caption.contains(counter))).toBe(true);
  });

  it('keeps the caption hidden while navigating between images', () => {
    renderLightbox();

    fireEvent.click(screen.getByRole('button', { name: 'Hide image caption' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));

    expect(
      screen.getByRole('button', { name: 'Show image caption' })
    ).toHaveAttribute('aria-expanded', 'false');

    const showButton = screen.getByRole('button', {
      name: 'Show image caption'
    });
    const caption = document.getElementById(
      showButton.getAttribute('aria-controls')
    );
    const counters = screen.getAllByText('Image 2 of 2');

    expect(counters.some(counter => !caption.contains(counter))).toBe(true);
  });
});
