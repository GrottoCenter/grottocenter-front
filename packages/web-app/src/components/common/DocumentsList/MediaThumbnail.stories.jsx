import poster from '@/../cypress/fixtures/model-preview.svg?url';
import panoramaSource from '@/../cypress/fixtures/panorama-preview.jpg?url';
import MediaThumbnail, { GalleryThumbnail } from './MediaThumbnail';

const meta = {
  title: 'Common/MediaThumbnail',
  component: MediaThumbnail
};

export default meta;

export const VideoWithoutPoster = {
  args: { isVideo: true, alt: 'cave.mp4' }
};

export const VideoWithPoster = {
  args: {
    isVideo: true,
    alt: 'cave.mp4',
    src: 'https://placehold.co/640x480'
  }
};

export const Panorama = {
  args: { isPanorama: true, alt: 'sphere.jpg', src: panoramaSource }
};

export const PanoramaWithoutThumbnail = {
  args: { isPanorama: true, alt: 'sphere.jpg' }
};

export const Model = {
  args: { isModel: true, alt: 'scan.glb', src: poster }
};

export const ModelWithoutThumbnail = {
  args: { isModel: true, alt: 'scan.glb' }
};

export const Gallery = {
  render: () => (
    <GalleryThumbnail
      file={{ fileName: 'scan.glb', thumbnails: { small: poster } }}
      onClick={() => {}}
    />
  )
};
