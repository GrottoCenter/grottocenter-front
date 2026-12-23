import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { useIntl } from 'react-intl';
import AppLink from '../AppLink';

const releaseVideo = video => {
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
};

const VideoPreview = ({ src, title, poster, shouldPlayOnOpen = false }) => {
  const { formatMessage } = useIntl();
  const videoRef = useRef(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    // Cleanup can remove src while React keeps the element (StrictMode effect
    // replay or a source change). Restore it when JSX is not applied again.
    if (video && !video.getAttribute('src')) video.setAttribute('src', src);
    if (video && shouldPlayOnOpen) {
      video.play().catch(() => {
        // A browser can require another tap. Keep native controls available
        // and let the media error event handle unsupported files.
      });
    }
    return () => releaseVideo(video);
  }, [src, shouldPlayOnOpen]);

  if (hasError) {
    return (
      <Box
        role="status"
        sx={{ p: 2, textAlign: 'center', color: 'common.white' }}>
        <Typography sx={{ mb: 1 }}>
          {formatMessage({ id: 'media.videoPlaybackError' })}
        </Typography>
        <AppLink href={src} sx={{ color: 'inherit' }}>
          {formatMessage({ id: 'media.openOriginal' })}
        </AppLink>
      </Box>
    );
  }

  return (
    <Box
      component="video"
      ref={videoRef}
      data-testid="video-preview"
      controls
      playsInline
      preload="metadata"
      src={src}
      poster={poster}
      aria-label={title}
      onError={() => {
        releaseVideo(videoRef.current);
        setHasError(true);
      }}
      sx={{
        width: '100%',
        maxHeight: '100%',
        display: 'block',
        bgcolor: 'common.black',
        borderRadius: 0.5
      }}
    />
  );
};

VideoPreview.propTypes = {
  src: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  poster: PropTypes.string,
  shouldPlayOnOpen: PropTypes.bool
};

export default VideoPreview;
