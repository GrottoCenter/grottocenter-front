import { StrictMode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import messages from '@/../public/lang/en.json';
import MediaLightbox from './MediaLightbox';
import * as imageUtils from './utils/imageUtils';

vi.mock('@/components/common/ModelPreview/modelViewer', () => ({
  ModelViewerElement: { modelCacheSize: 5 }
}));

const media = [
  { fileName: 'plan.png', completePath: '/plan.png' },
  {
    fileName: 'cave.webm',
    completePath: '/cave.webm',
    documentTitle: 'Cave video',
    description: 'Video description'
  },
  { fileName: 'second.mp4', completePath: '/second.mp4' }
];

const viewer = (open = true, initialIndex = 0, items = media) => (
  <IntlProvider locale="en" messages={messages}>
    <MemoryRouter>
      <MediaLightbox
        media={items}
        open={open}
        initialIndex={initialIndex}
        onClose={() => {}}
      />
    </MemoryRouter>
  </IntlProvider>
);

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Mixed media lightbox', () => {
  it('only listens for navigation while the gallery is open', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { rerender } = render(viewer(false));
    expect(add).not.toHaveBeenCalledWith('keydown', expect.any(Function));
    rerender(viewer());
    const listener = add.mock.calls.find(([type]) => type === 'keydown')[1];
    rerender(viewer(false));
    expect(remove).toHaveBeenCalledWith('keydown', listener);
  });

  it('starts a lightweight preview on a direct click and only reopens the last successful preview on navigation', async () => {
    const models = [
      {
        fileName: 'first.glb',
        completePath: '/first.glb',
        modelPreviewUrl: '/previews/first.glb'
      },
      {
        fileName: 'second.GLB',
        completePath: '/second.GLB',
        modelPreviewUrl: '/previews/second.GLB'
      }
    ];
    const gallery = (open, initialIndex) => (
      <IntlProvider locale="en" messages={messages}>
        <StrictMode>
          <MediaLightbox
            media={models}
            open={open}
            initialIndex={initialIndex}
            onClose={() => {}}
          />
        </StrictMode>
      </IntlProvider>
    );
    // ModelPreview assigns src and attaches its load listener in an effect
    // after the custom element has mounted.
    const waitForModel = async model => {
      const expected = new URL(model.modelPreviewUrl, window.location.href)
        .href;
      await waitFor(() =>
        expect(screen.getByTestId('model-viewer').src).toBe(expected)
      );
      return screen.getByTestId('model-viewer');
    };
    const { rerender } = render(gallery(true, 0));
    const first = await waitForModel(models[0]);
    fireEvent.load(first);
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(screen.getByTestId('model-viewer')).toBe(first);
    const next = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    next();
    expect(screen.queryByTestId('model-viewer')).toBeNull();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeVisible();
    next();
    await waitForModel(models[0]);
    next();
    fireEvent.click(screen.getByRole('button', { name: 'View in 3D' }));
    fireEvent.load(await waitForModel(models[1]));
    next();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeVisible();
    rerender(gallery(false, 0));
    rerender(gallery(true, 1));
    await waitForModel(models[1]);
  });

  it('resets the model when the API replaces either source at the same index', async () => {
    const model = {
      fileName: 'scan.glb',
      completePath: '/large.glb',
      modelPreviewUrl: '/small.glb'
    };
    const gallery = file => (
      <IntlProvider locale="en" messages={messages}>
        <MediaLightbox media={[file]} open onClose={() => {}} />
      </IntlProvider>
    );
    const { rerender } = render(gallery(model));
    const first = await screen.findByTestId('model-viewer');
    fireEvent.load(first);
    fireEvent.click(screen.getByRole('button', { name: 'Dark background' }));
    rerender(gallery({ ...model, completePath: '/new.glb' }));
    expect(first).not.toBeInTheDocument();
    expect(screen.getByTestId('model-preview-frame')).toHaveAttribute(
      'data-background',
      'light'
    );
    const second = await screen.findByTestId('model-viewer');
    rerender(
      gallery({ ...model, completePath: '/new.glb', modelPreviewUrl: null })
    );
    expect(second).not.toBeInTheDocument();
    expect(screen.getByTestId('model-preview')).toHaveAttribute(
      'data-status',
      'idle'
    );
    expect(screen.queryByTestId('model-preview-controls')).toBeNull();
  });

  it('keeps the original downloadable and asks before opening it when the preview is missing', async () => {
    const download = vi.spyOn(imageUtils, 'downloadFile').mockResolvedValue();
    const model = {
      fileName: 'without-preview.glb',
      completePath: '/original.glb'
    };
    render(
      <IntlProvider locale="en" messages={messages}>
        <MemoryRouter>
          <MediaLightbox media={[model]} open onClose={() => {}} />
        </MemoryRouter>
      </IntlProvider>
    );

    expect(screen.queryByTestId('model-viewer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(download).toHaveBeenCalledWith(model.completePath, model.fileName);
    expect(screen.queryByTestId('model-preview-original')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'View in 3D' }));
    await waitFor(() =>
      expect(screen.getByTestId('model-viewer').src).toBe(
        new URL(model.completePath, window.location.href).href
      )
    );
  });

  it('keeps the player usable when the browser blocks playback on opening', async () => {
    const { play } = HTMLMediaElement.prototype;
    play.mockRejectedValueOnce(new DOMException('Blocked', 'NotAllowedError'));
    render(viewer(true, 1));
    expect(play).toHaveBeenCalledTimes(1);
    const video = await screen.findByTestId('video-preview');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('src', '/cave.webm');
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Hide media caption' }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('does not start a replacement video when the gallery refreshes', () => {
    const { rerender } = render(viewer(true, 1));
    rerender(viewer(true, 1, [media[0], media[2]]));
    expect(screen.getByTestId('video-preview')).toHaveAttribute(
      'src',
      '/second.mp4'
    );
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it('stays on the selected video when it ends and leaves it paused when revisited', () => {
    render(viewer(true, 1));
    const video = screen.getByTestId('video-preview');
    fireEvent.ended(video);
    expect(screen.getByTestId('video-preview')).toBe(video);
    fireEvent.click(screen.getByRole('button', { name: 'Previous media' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    expect(screen.getByTestId('video-preview')).toHaveAttribute(
      'src',
      '/cave.webm'
    );
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
  });

  it('restores the video source after StrictMode replays its cleanup', () => {
    const { rerender } = render(<StrictMode>{viewer()}</StrictMode>);
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    const video = screen.getByTestId('video-preview');
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(video).toHaveAttribute('src', '/cave.webm');
    rerender(<StrictMode>{viewer(false)}</StrictMode>);
    expect(video).not.toHaveAttribute('src');
  });

  it('labels the caption action for its current state across images and videos', () => {
    render(viewer());
    const hideButton = screen.getByRole('button', {
      name: 'Hide media caption'
    });
    expect(hideButton).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(hideButton);
    expect(
      screen.getByRole('button', { name: 'Show media caption' })
    ).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show media caption' }));
    expect(
      screen.getByRole('button', { name: 'Hide media caption' })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('loads only the active medium and releases videos on navigation and closure', () => {
    const download = vi.spyOn(imageUtils, 'downloadFile').mockResolvedValue();
    const { container, rerender } = render(viewer());
    expect(screen.getByTestId('lightbox-image')).toHaveAttribute(
      'src',
      '/plan.png'
    );
    expect(container.querySelector('video')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    const video = screen.getByTestId('video-preview');
    expect(video).toHaveAttribute('src', '/cave.webm');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).not.toHaveAttribute('autoplay');
    expect(screen.queryByTestId('lightbox-image')).toBeNull();
    expect(screen.getByText('Video description')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(download).toHaveBeenCalledWith('/cave.webm', 'cave.webm');
    expect(screen.queryByRole('progressbar')).toBeNull();

    fireEvent.wheel(video, { deltaY: -100 });
    expect(screen.queryByRole('button', { name: 'Reset zoom' })).toBeNull();
    fireEvent.keyDown(video, { key: 'ArrowRight' });
    expect(video).toHaveAttribute('src', '/cave.webm');

    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(video).not.toHaveAttribute('src');
    const nextVideo = screen.getByTestId('video-preview');
    expect(nextVideo).toHaveAttribute('src', '/second.mp4');
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(download).toHaveBeenLastCalledWith('/second.mp4', 'second.mp4');
    rerender(viewer(false));
    expect(nextVideo).not.toHaveAttribute('src');
    expect(screen.queryByTestId('video-preview')).toBeNull();
  });

  it('shows an original-file fallback on playback failure and resets it for the next video', () => {
    const download = vi.spyOn(imageUtils, 'downloadFile').mockResolvedValue();
    render(viewer());
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    const video = screen.getByTestId('video-preview');
    fireEvent.error(video);
    expect(screen.getByRole('status')).toHaveTextContent(
      'This video cannot be played in your browser.'
    );
    expect(
      screen.getByRole('link', { name: 'Open the original file' })
    ).toHaveAttribute('href', '/cave.webm');
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(download).toHaveBeenCalledWith('/cave.webm', 'cave.webm');
    expect(video).not.toHaveAttribute('src');
    fireEvent.click(screen.getByRole('button', { name: 'Next media' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByTestId('video-preview')).toHaveAttribute(
      'src',
      '/second.mp4'
    );
  });
});
