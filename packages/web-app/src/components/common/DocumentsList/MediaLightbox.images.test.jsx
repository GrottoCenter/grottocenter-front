import {
  act,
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

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const point = (clientX, clientY = 100) => ({ clientX, clientY });
const tap = stage => {
  fireEvent.touchStart(stage, { touches: [point(120)] });
  fireEvent.touchEnd(stage, { touches: [], changedTouches: [point(120)] });
};

describe('Lightbox gestures', () => {
  it('uses the caption toggle for a tap and only zooms for a double tap', () => {
    vi.useFakeTimers();
    renderLightbox();
    const stage = screen.getByTestId('lightbox-image-stage');
    const toggle = screen.getByTestId('lightbox-caption-toggle');
    tap(stage);
    act(() => vi.advanceTimersByTime(310));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen
        .getAllByText('Image 1 of 2')
        .some(counter => !counter.closest('[aria-hidden="true"]'))
    ).toBe(true);
    tap(stage);
    tap(stage);
    act(() => vi.advanceTimersByTime(310));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('lightbox-image').style.transform).toContain(
      'scale(2.5)'
    );
    tap(stage);
    act(() => vi.advanceTimersByTime(310));
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('previews only a thumbnail, cancels short or interrupted drags and swipes both ways', () => {
    renderLightbox();
    const drag = end => {
      const stage = screen.getByTestId('lightbox-image-stage');
      fireEvent.touchStart(stage, { touches: [point(160)] });
      fireEvent.touchMove(stage, { touches: [end] });
      return stage;
    };
    const initial = screen.getByTestId('lightbox-image');
    fireEvent.load(initial);
    const stage = drag(point(30));
    expect(stage.querySelector('img[aria-hidden="true"]')).toHaveAttribute(
      'src',
      images[1].thumbnails.large
    );
    expect(stage.querySelector('img[src="/second.jpg"]')).toBeNull();
    fireEvent.touchCancel(stage);
    expect(stage.querySelector('img[aria-hidden="true"]')).toBeNull();
    fireEvent.touchEnd(drag(point(140)));
    fireEvent.touchEnd(drag(point(30, 260)));
    expect(screen.getByTestId('lightbox-image')).toBe(initial);
    const swiping = drag(point(30));
    const preview = swiping.querySelector('img[aria-hidden="true"]');
    fireEvent.touchEnd(swiping);
    expect(screen.getByTestId('lightbox-loading-preview')).toBe(preview);
    expect(screen.getByTestId('lightbox-image')).toHaveAttribute(
      'src',
      '/second.jpg'
    );
    fireEvent.touchEnd(drag(point(300)));
    expect(screen.getByTestId('lightbox-image')).toHaveAttribute(
      'src',
      '/first.jpg'
    );
  });

  it('pans while enlarged and recenters after a pinch without a stray swipe or tap', () => {
    vi.useFakeTimers();
    renderLightbox();
    const stage = screen.getByTestId('lightbox-image-stage');
    const image = screen.getByTestId('lightbox-image');
    const pinch = (from, to) => {
      fireEvent.touchStart(stage, { touches: [point(0), point(from)] });
      fireEvent.touchMove(stage, { touches: [point(0), point(to)] });
      fireEvent.touchEnd(stage, { touches: [point(0)] });
      fireEvent.touchEnd(stage, { touches: [] });
    };
    pinch(100, 200);
    fireEvent.touchStart(stage, { touches: [point(100)] });
    fireEvent.touchMove(stage, { touches: [point(260, 140)] });
    fireEvent.touchEnd(stage);
    expect(image.style.transform).toContain('translate(80px, 20px)');
    pinch(200, 150);
    expect(image.style.transform).toContain('scale(1.5)');
    pinch(150, 90);
    act(() => vi.advanceTimersByTime(310));
    expect(image.style.transform).toMatch(resetTransform);
    expect(screen.getByTestId('lightbox-image')).toBe(image);
    expect(screen.getByTestId('lightbox-caption-toggle')).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('resets the pan when the wheel reaches 100% during a drag', () => {
    renderLightbox();
    const image = screen.getByTestId('lightbox-image');
    fireEvent.wheel(image, { deltaY: -100 });
    fireEvent.mouseDown(image, point(50));
    fireEvent.mouseMove(image, point(110, 150));
    fireEvent.wheel(image, { deltaY: 100 });
    fireEvent.mouseMove(image, point(140, 180));
    expect(image.style.transform).toMatch(resetTransform);
  });

  it('cancels a pending caption change when navigating', () => {
    vi.useFakeTimers();
    renderLightbox();
    const stage = screen.getByTestId('lightbox-image-stage');
    tap(stage);
    fireEvent.keyDown(stage, { key: 'ArrowRight' });
    act(() => vi.advanceTimersByTime(310));
    expect(screen.getByTestId('lightbox-caption-toggle')).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });
});

describe('MediaLightbox original images', () => {
  it('keeps the image mounted until the dialog exit transition finishes', async () => {
    const { rerender } = renderLightbox();
    const image = screen.getByTestId('lightbox-image');
    rerender(viewer(false));
    expect(image).toBeInTheDocument();
    await waitForElementToBeRemoved(image);
  });

  it('loads only the active original and keeps its source while zooming', () => {
    vi.useFakeTimers();
    renderLightbox();

    const image = screen.getByRole('img', { name: 'first.jpg' });
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(image).toHaveAttribute('src', '/first.jpg');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.load(image);
    act(() => vi.advanceTimersByTime(300));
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

  it('keeps the preview until decoding completes and delays the indicator on each slide', async () => {
    vi.useFakeTimers();
    renderLightbox();
    fireEvent.load(screen.getByRole('img', { name: 'first.jpg' }));

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    const secondImage = screen.getByRole('img', { name: 'second.jpg' });
    expect(secondImage).toHaveAttribute('src', '/second.jpg');
    expect(screen.getAllByRole('img')).toHaveLength(1);
    const preview = screen.getByTestId('lightbox-loading-preview');
    expect(preview).toHaveAttribute('src', images[1].thumbnails.large);
    const decoded = Promise.withResolvers();
    secondImage.decode = () => decoded.promise;
    loadImage(secondImage, 600, 400);
    act(() => vi.advanceTimersByTime(249));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading ...');
    expect(preview).toBeInTheDocument();
    expect(secondImage).toHaveStyle({ opacity: '0' });
    expect(secondImage).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)' });

    await act(async () => decoded.resolve());
    expect(preview).not.toBeInTheDocument();
    expect(secondImage).toHaveStyle({ opacity: '1' });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(250));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    fireEvent.load(screen.getByRole('img', { name: 'first.jpg' }));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('clears the loading indicator if the original fails to load', () => {
    vi.useFakeTimers();
    renderLightbox();
    act(() => vi.advanceTimersByTime(250));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    fireEvent.error(screen.getByRole('img', { name: 'first.jpg' }));
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    act(() => vi.advanceTimersByTime(250));
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('ignores a late decode after another swipe and handles a rejected decode', async () => {
    renderLightbox();
    const first = screen.getByTestId('lightbox-image');
    const decoded = Promise.withResolvers();
    first.decode = () => decoded.promise;
    loadImage(first, 400, 800);
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    await act(async () => decoded.resolve());
    const second = screen.getByTestId('lightbox-image');
    expect(second).toHaveStyle({ opacity: '0' });
    expect(screen.getByTestId('lightbox-loading-preview')).toHaveAttribute(
      'src',
      images[1].thumbnails.large
    );
    second.decode = () => Promise.reject(new Error('Unavailable'));
    await act(async () => loadImage(second, 600, 400));
    expect(second).toHaveStyle({ opacity: '1' });
    expect(screen.queryByTestId('lightbox-loading-preview')).toBeNull();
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
