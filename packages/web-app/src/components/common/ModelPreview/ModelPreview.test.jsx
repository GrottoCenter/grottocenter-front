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

const renderPreview = () =>
  render(
    <ModelPreview src={MODEL_URL} title="scan.glb" poster={POSTER_URL} />,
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
    render(
      <ModelPreview
        src={MODEL_URL}
        originalSrc={ORIGINAL_URL}
        actionsContainer={document.body}
        title="scan.glb"
      />,
      { wrapper: Wrapper }
    );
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

  it('starts a new idle session when API data changes the model URL', async () => {
    const { rerender } = renderPreview();
    const viewer = await startPreview();
    fireEvent.load(viewer);
    fireEvent.click(screen.getByRole('button', { name: 'Dark background' }));

    rerender(
      <ModelPreview
        src="https://models.example.org/other.glb"
        title="other.glb"
      />
    );
    expect(screen.getByTestId('model-preview')).toHaveAttribute(
      'data-status',
      'idle'
    );
    expect(screen.getByTestId('model-preview-frame')).toHaveAttribute(
      'data-background',
      'light'
    );
    expect(screen.queryByTestId('model-viewer')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('model-preview-controls')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('model-preview-poster')
    ).not.toBeInTheDocument();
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
    await waitFor(() => {
      const retryViewer = screen.getByTestId('model-viewer');
      expect(retryViewer).not.toBe(firstViewer);
      expect(
        new URL(retryViewer.src).searchParams.has('modelPreviewRetry')
      ).toBe(true);
    });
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
      renderPreview();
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
