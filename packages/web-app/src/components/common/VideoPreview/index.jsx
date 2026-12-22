import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography } from '@mui/material';
import { useIntl } from 'react-intl';
import MediaThumbnail from '@/components/common/DocumentsList/MediaThumbnail';
import { downloadFile } from '@/components/common/DocumentsList/utils/imageUtils';
import AppLink from '../AppLink';

const releaseVideo = video => {
  if (!video) return;
  video.pause();
  video.removeAttribute('src');
  video.load();
};

const VideoPreview = ({
  src,
  title,
  poster,
  thumbnail,
  isLightbox = false
}) => {
  const { formatMessage } = useIntl();
  const videoRef = useRef(null);
  const [hasOpened, setHasOpened] = useState(!thumbnail);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    // Cleanup can remove src while React keeps the element (StrictMode effect
    // replay or a source change). Restore it when JSX is not applied again.
    if (video && !video.getAttribute('src')) video.setAttribute('src', src);
    return () => releaseVideo(video);
  }, [src, hasOpened]);

  if (!hasOpened) {
    return (
      <MediaThumbnail
        src={thumbnail.src}
        srcSet={thumbnail.srcSet}
        alt={title}
        isVideo
        onClick={() => setHasOpened(true)}
      />
    );
  }

  if (hasError) {
    return (
      <Box
        role="status"
        sx={{
          p: 2,
          textAlign: 'center',
          color: isLightbox ? 'white' : undefined
        }}>
        <Typography sx={{ mb: 1 }}>
          {formatMessage({ id: 'media.videoPlaybackError' })}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1
          }}>
          <AppLink href={src} sx={{ color: 'inherit' }}>
            {formatMessage({ id: 'media.openOriginal' })}
          </AppLink>
          {!isLightbox && (
            <Button onClick={() => downloadFile(src, title)}>
              {formatMessage({ id: 'Download' })}
            </Button>
          )}
        </Box>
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
        maxHeight: isLightbox ? '100%' : { xs: 320, sm: 480, md: 600 },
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
  thumbnail: PropTypes.shape({
    src: PropTypes.string,
    srcSet: PropTypes.string
  }),
  isLightbox: PropTypes.bool
};

export default VideoPreview;
