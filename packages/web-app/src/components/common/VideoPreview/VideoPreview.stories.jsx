import video from '@/../cypress/fixtures/media-preview.webm';
import VideoPreview from './index';

const meta = {
  title: 'Common/VideoPreview',
  component: VideoPreview,
  decorators: [
    Story => (
      <div style={{ background: 'black' }}>
        <Story />
      </div>
    )
  ]
};

export default meta;

export const Default = {
  args: {
    src: video,
    title: 'Video'
  }
};

export const Unavailable = {
  args: { src: '/unavailable.mp4', title: 'Unavailable video' }
};
