import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import messages from '@/../public/lang/en.json';
import ModelPreview from './index';

// jsdom covers session/error lifecycle only. The browser tests load an actual
// GLB with the real engine to verify rendering and camera interactions.
vi.mock('./modelViewer', () => ({
  ModelViewerElement: { modelCacheSize: 5 }
}));

const MODEL_URL = 'https://models.example.org/scan.glb';
const ORIGINAL_URL = 'https://models.example.org/original.glb';
const POSTER_URL = 'https://models.example.org/thumbnail.webp';
const Wrapper = ({ children }) => (
  <IntlProvider locale="en" messages={messages}>
    {children}
  </IntlProvider>
);

const renderPreview = originalSrc =>
  render(
    <ModelPreview
      src={MODEL_URL}
      originalSrc={originalSrc}
      title="scan.glb"
      poster={POSTER_URL}
    />,
    { wrapper: Wrapper }
  );

// The load listener is installed just before the effect assigns the URL.
const waitForViewer = async url => {
  await waitFor(() => expect(screen.getByTestId('model-viewer').src).toBe(url));
  return screen.getByTestId('model-viewer');
};

const startPreview = () => {
  fireEvent.click(screen.getByRole('button', { name: 'View in 3D' }));
  return waitForViewer(MODEL_URL);
};

const viewOriginal = () =>
  fireEvent.click(screen.getByRole('button', { name: 'View original in 3D' }));

const waitForRetry = async source => {
  await waitFor(() => {
    const url = new URL(screen.getByTestId('model-viewer').src);
    expect(url.searchParams.has('modelPreviewRetry')).toBe(true);
    url.searchParams.delete('modelPreviewRetry');
    expect(url.href).toBe(source);
  });
  return screen.getByTestId('model-viewer');
};

describe('ModelPreview sessions', () => {
  it('shows an optional image without creating a 3D viewer or controls', () => {
    renderPreview();
    expect(screen.getByTestId('model-preview-poster')).toHaveAttribute(
      'src',
      POSTER_URL
    );
    expect(screen.queryByTestId('model-viewer')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('model-preview-controls')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeEnabled();
  });

  it('shows the icon for the quality available on the next click', async () => {
    renderPreview(ORIGINAL_URL);
    fireEvent.load(await startPreview());
    const hdButton = screen.getByRole('button', {
      name: 'View original in 3D'
    });
    expect(hdButton).toContainElement(screen.getByTestId('HdIcon'));

    fireEvent.click(hdButton);
    fireEvent.load(await waitForViewer(ORIGINAL_URL));
    const sdButton = screen.getByRole('button', { name: 'Preview' });
    expect(sdButton).toContainElement(screen.getByTestId('SdIcon'));

    fireEvent.click(sdButton);
    fireEvent.load(await waitForViewer(MODEL_URL));
    expect(screen.getByTestId('HdIcon')).toBeVisible();
  });

  it('retries a failed original after returning to the preview and reuses the working HD URL', async () => {
    renderPreview(ORIGINAL_URL);
    fireEvent.load(await startPreview());
    viewOriginal();
    fireEvent.error(await waitForViewer(ORIGINAL_URL));

    fireEvent.load(await startPreview());
    viewOriginal();
    const retry = await waitForRetry(ORIGINAL_URL);
    const workingUrl = retry.src;
    fireEvent.load(retry);

    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.load(await waitForViewer(MODEL_URL));
    viewOriginal();
    fireEvent.load(await waitForViewer(workingUrl));
  });

  it('offers the original on demand when the preview fails and can still retry the preview', async () => {
    renderPreview(ORIGINAL_URL);
    fireEvent.error(await startPreview());
    expect(screen.queryByTestId('model-viewer')).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'View original in 3D' })
    ).toHaveAccessibleDescription(messages['modelPreview.originalWarning']);

    viewOriginal();
    fireEvent.load(await waitForViewer(ORIGINAL_URL));
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
    fireEvent.load(await waitForRetry(MODEL_URL));
    expect(screen.getByTestId('HdIcon')).toBeVisible();
  });

  it('falls back from a broken thumbnail and accepts a later API thumbnail', () => {
    const { rerender } = renderPreview();
    fireEvent.error(screen.getByTestId('model-preview-poster'));
    expect(
      screen.queryByTestId('model-preview-poster')
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeEnabled();

    rerender(
      <ModelPreview
        src={MODEL_URL}
        title="scan.glb"
        poster="https://models.example.org/new-thumbnail.webp"
      />
    );
    expect(screen.getByTestId('model-preview-poster')).toHaveAttribute(
      'src',
      'https://models.example.org/new-thumbnail.webp'
    );
    expect(screen.queryByTestId('model-viewer')).not.toBeInTheDocument();
  });

  it('reports measured progress and waits for load even after reaching 100%', async () => {
    renderPreview();
    const viewer = await startPreview();
    const initialIndicator = screen.getByRole('progressbar');
    expect(initialIndicator).not.toHaveAttribute('aria-valuenow');
    expect(initialIndicator.querySelector('svg')).not.toBeNull();

    fireEvent(
      viewer,
      new CustomEvent('progress', { detail: { totalProgress: 0.42 } })
    );
    expect(screen.getByRole('progressbar')).toBe(initialIndicator);
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Loading ...');
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '42'
    );
    expect(screen.getByText('42%')).toBeInTheDocument();

    fireEvent(
      viewer,
      new CustomEvent('progress', { detail: { totalProgress: 1 } })
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100'
    );
    expect(screen.getByTestId('model-preview')).toHaveAttribute(
      'data-status',
      'loading'
    );
    fireEvent.load(viewer);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('retries a failed URL without accepting events from the old viewer', async () => {
    renderPreview();
    const firstViewer = await startPreview();
    fireEvent.error(firstViewer);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to display this 3D model.'
    );
    expect(firstViewer).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await waitForRetry(MODEL_URL)).not.toBe(firstViewer);
    fireEvent.load(firstViewer);
    expect(screen.getByTestId('model-preview')).toHaveAttribute(
      'data-status',
      'loading'
    );
    fireEvent.load(screen.getByTestId('model-viewer'));
    expect(screen.getByTestId('model-preview')).toHaveAttribute(
      'data-status',
      'ready'
    );
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
  });

  it.each(['loading', 'ready'])(
    'releases the %s viewer on WebGL context loss even if load follows immediately',
    async status => {
      renderPreview(ORIGINAL_URL);
      const viewer = await startPreview();
      if (status === 'ready') fireEvent.load(viewer);

      act(() => {
        viewer.dispatchEvent(
          new CustomEvent('error', { detail: { type: 'webglcontextlost' } })
        );
        viewer.dispatchEvent(
          new CustomEvent('progress', { detail: { totalProgress: 1 } })
        );
        viewer.dispatchEvent(new Event('load'));
      });

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Your browser lost access to 3D graphics.'
      );
      expect(viewer).not.toBeInTheDocument();
      expect(viewer.src).toBeNull();
      expect(screen.queryByTestId('model-preview-controls')).toBeNull();
      expect(screen.getByTestId('model-preview-poster')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'View original in 3D' })
      ).toBeNull();
    }
  );

  it('discards a pending camera operation when the viewer closes', async () => {
    const { unmount } = renderPreview();
    const viewer = await startPreview();
    let finishUpdate;
    viewer.updateComplete = new Promise(resolve => {
      finishUpdate = resolve;
    });
    viewer.jumpCameraToGoal = vi.fn();
    fireEvent.load(viewer);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    unmount();
    await act(async () => finishUpdate());

    expect(viewer.jumpCameraToGoal).not.toHaveBeenCalled();
    expect(viewer).not.toBeInTheDocument();
    expect(viewer.src).toBeNull();
  });
});
