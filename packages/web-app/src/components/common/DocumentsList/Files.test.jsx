import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import Files from './Files';

vi.mock('./MediaLightbox', () => ({ default: () => null }));

const modelFile = {
  fileName: 'cave-scan.GLB',
  completePath: 'https://files.example.org/cave-scan.glb'
};

const renderFiles = ({ files, onMediaClick, mediaIndexOffset }) =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter>
        <Files
          files={files}
          onMediaClick={onMediaClick}
          mediaIndexOffset={mediaIndexOffset}
        />
      </MemoryRouter>
    </IntlProvider>
  );

describe('Document file thumbnails', () => {
  it.each([undefined, null, {}, { small: '/missing.webp' }])(
    'keeps panoramas reachable without loading originals when thumbnails are missing or broken',
    thumbnails => {
      const onMediaClick = vi.fn();
      const { container } = renderFiles({
        files: [
          {
            fileName: 'sphere.jpg',
            completePath: '/original.jpg',
            isPanorama: true,
            thumbnails
          }
        ],
        onMediaClick
      });
      const thumbnail = container.querySelector('img');
      if (thumbnail) fireEvent.error(thumbnail);
      expect(container.querySelector('img[src="/original.jpg"]')).toBeNull();
      expect(screen.getByTestId('panorama-thumbnail-badge')).toHaveTextContent(
        '360°'
      );
      expect(
        screen.getByRole('button', { name: 'sphere.jpg' })
      ).toHaveAccessibleDescription(messages['panorama.view']);
      fireEvent.click(screen.getByRole('button', { name: 'sphere.jpg' }));
      expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(0);
    }
  );
  it.each(['avi', 'MPEG'])(
    'keeps %s attachments as file links and out of gallery indexes',
    extension => {
      const onMediaClick = vi.fn();
      const fileName = `video.${extension}`;
      const { container } = renderFiles({
        files: [
          { fileName, completePath: `/video.${extension}` },
          { fileName: 'plan.png', completePath: '/plan.png' }
        ],
        onMediaClick,
        mediaIndexOffset: 4
      });

      expect(screen.getByRole('link', { name: fileName })).toHaveAttribute(
        'href',
        `/video.${extension}`
      );
      expect(container.querySelector('video')).toBeNull();
      expect(
        screen.queryByRole('button', { name: `Open video: ${fileName}` })
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'plan.png' }));
      expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(4);
    }
  );

  it('keeps glTF download-only even when the API provides a thumbnail', () => {
    const file = {
      fileName: 'terrain.gltf',
      completePath: 'https://files.example.org/terrain.gltf',
      thumbnails: { small: 'https://files.example.org/terrain.webp' }
    };
    renderFiles({ files: [file] });

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: file.fileName })).toHaveAttribute(
      'href',
      file.completePath
    );
  });

  it.each(['small', 'medium', 'large'])(
    'opens a model from its %s thumbnail',
    size => {
      const thumbnailUrl = `https://files.example.org/${size}/cave-scan.webp`;
      const onMediaClick = vi.fn();
      renderFiles({
        onMediaClick,
        files: [{ ...modelFile, thumbnails: { [size]: thumbnailUrl } }]
      });

      const thumbnail = screen.getByRole('img', { name: modelFile.fileName });
      expect(thumbnail).toHaveAttribute('src', thumbnailUrl);
      expect(thumbnail).toHaveAttribute(
        'srcset',
        expect.stringContaining(size)
      );
      expect(thumbnail).toHaveAttribute('loading', 'lazy');
      expect(thumbnail).toHaveStyle({ objectFit: 'contain' });
      const button = screen.getByRole('button', { name: modelFile.fileName });
      expect(button).toHaveAccessibleDescription('View in 3D');
      fireEvent.click(button);
      expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(0);
    }
  );

  it.each([undefined, null, { small: null, medium: null, large: null }])(
    'opens models without thumbnails without requesting the model as an image',
    thumbnails => {
      const onMediaClick = vi.fn();
      renderFiles({ files: [{ ...modelFile, thumbnails }], onMediaClick });

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: modelFile.fileName }));
      expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(0);
    }
  );

  it('keeps models and images in file order with a shared offset', () => {
    const onMediaClick = vi.fn();
    renderFiles({
      files: [
        {
          ...modelFile,
          thumbnails: { small: 'https://files.example.org/cave-scan.webp' }
        },
        { fileName: 'plan.png', completePath: '/plan.png' },
        { fileName: 'section.png', completePath: '/section.png' }
      ],
      onMediaClick,
      mediaIndexOffset: 4
    });

    fireEvent.click(screen.getByRole('button', { name: 'section.png' }));
    expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(6);
    fireEvent.click(screen.getByRole('button', { name: 'plan.png' }));
    expect(onMediaClick).toHaveBeenLastCalledWith(5);
    fireEvent.click(screen.getByRole('button', { name: modelFile.fileName }));
    expect(onMediaClick).toHaveBeenLastCalledWith(4);
  });

  it.each(['MP4', 'webm', 'ogv'])(
    'opens %s videos in file order without requesting the video as an image',
    extension => {
      const onMediaClick = vi.fn();
      const video = {
        fileName: `video.${extension}`,
        completePath: `/video.${extension}`
      };
      const { container } = renderFiles({
        files: [
          { fileName: 'plan.png', completePath: '/plan.png' },
          video,
          { fileName: 'animation.gif', completePath: '/animation.gif' }
        ],
        onMediaClick,
        mediaIndexOffset: 4
      });
      const button = screen.getByRole('button', {
        name: `Open video: ${video.fileName}`
      });
      expect(button.querySelector('img')).toBeNull();
      expect(container.querySelector('video')).toBeNull();
      expect(screen.queryByRole('link', { name: video.fileName })).toBeNull();
      expect(screen.queryByText(video.fileName)).not.toBeInTheDocument();
      fireEvent.click(button);
      expect(onMediaClick).toHaveBeenLastCalledWith(5);
      fireEvent.click(screen.getByRole('button', { name: 'animation.gif' }));
      expect(onMediaClick).toHaveBeenLastCalledWith(6);
    }
  );

  it('uses a video poster and falls back to a clickable tile if it fails', () => {
    const onMediaClick = vi.fn();
    renderFiles({
      files: [
        {
          fileName: 'video.mp4',
          completePath: '/video.mp4',
          thumbnails: { medium: '/poster.webp' }
        }
      ],
      onMediaClick
    });
    const poster = screen.getByRole('img', { name: 'video.mp4' });
    expect(poster).toHaveAttribute('src', '/poster.webp');
    expect(screen.queryByText('video.mp4')).not.toBeInTheDocument();
    fireEvent.error(poster);
    expect(screen.queryByText('video.mp4')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Open video: video.mp4' })
    );
    expect(onMediaClick).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('keeps the 3D button accessible if the thumbnail fails to load', () => {
    renderFiles({
      files: [
        {
          ...modelFile,
          thumbnails: { small: 'https://files.example.org/missing.webp' }
        }
      ]
    });

    fireEvent.error(screen.getByRole('img', { name: modelFile.fileName }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: modelFile.fileName })
    ).toHaveAccessibleDescription('View in 3D');
  });
});
