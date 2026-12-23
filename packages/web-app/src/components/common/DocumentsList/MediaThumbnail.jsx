import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Card, CardActionArea, Skeleton, Box, Typography } from '@mui/material';
import { alpha, styled } from '@mui/material/styles';
import { Description, PlayArrow, ThreeSixty } from '@mui/icons-material';
import PlayCircleOutline from '@mui/icons-material/PlayCircleOutlined';
import { useIntl } from 'react-intl';
import ViewInAr from '@mui/icons-material/ViewInAr';
import AppLink from '@/components/common/AppLink';
import { FilePropTypes } from '@/types/document.type';
import {
  getMediaThumbnailSources,
  isModelFile,
  isVideoFile
} from '@/utils/mediaUtils';
import { decodeFileName, isSvgFile, openFilePreview } from './utils/imageUtils';

// Preview count at which tiles stop sharing one card and get a tiling of their
// own. DocumentsList imports it to give those documents the full row, so the
// two layouts switch on the same number rather than on two literals.
export const GALLERY_MIN_IMAGES = 4;

// Every track is `1fr`: the container dictates thumbnail size, and height is
// bounded per consumer instead (see `maxHeight` below).
// - below the gallery threshold → exactly `count` columns sharing the width;
//   `auto-fill` sometimes fits only one track in narrow parents like
//   DocumentDetails' MainColumn.
// - at or above it → auto-fill tiling from a 240px floor, `1fr` absorbing the
//   leftover instead of stranding it at the right edge.
// Below `sm` everything collapses to a single column.
export const ThumbnailsGrid = styled(Box, {
  shouldForwardProp: prop => prop[0] !== '$'
})(({ theme, $count }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  [theme.breakpoints.up('sm')]: {
    gridTemplateColumns:
      $count < GALLERY_MIN_IMAGES
        ? `repeat(${$count}, minmax(0, 1fr))`
        : 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))'
  }
}));

// Guards the one case where filling the track backfires: a single column in a
// wide container would build a tower out of one photo. Past the cap the 4/3 box
// letterboxes and `object-fit: cover` crops.
const ThumbnailCard = styled(Card, {
  shouldForwardProp: prop => prop[0] !== '$'
})(({ theme, $maxHeight, $aspectRatio }) => ({
  width: '100%',
  aspectRatio: $aspectRatio || '4 / 3',
  position: 'relative',
  // In a row of photos, share width in proportion to each image's aspect
  // ratio so portrait and landscape thumbnails have the same height.
  ...($aspectRatio && { flex: `${$aspectRatio} 1 0%`, minWidth: 0 }),
  maxHeight: $maxHeight,
  cursor: 'pointer',
  transition: 'box-shadow 0.3s ease',
  '&:hover': {
    boxShadow: theme.shadows[4]
  }
}));

const ThumbnailImage = styled('img')`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

const FallbackIconWrapper = styled(Box)`
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.palette.grey[200]};
  border-radius: 4px;
`;

const VideoFallback = styled(FallbackIconWrapper)(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `linear-gradient(135deg, ${alpha(
    theme.palette.primary.main,
    0.04
  )}, ${alpha(theme.palette.primary.main, 0.14)})`,
  '.Mui-focusVisible &': {
    outline: `3px solid ${theme.palette.primary.main}`,
    outlineOffset: -3
  }
}));

const VideoPlayControl = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: theme.spacing(9),
  height: theme.spacing(9),
  borderRadius: '50%',
  color: theme.palette.primary.contrastText,
  backgroundColor: theme.palette.primary.main,
  boxShadow: `0 0 0 ${theme.spacing(1)} ${alpha(
    theme.palette.primary.main,
    0.08
  )}`,
  transition: theme.transitions.create(['background-color', 'box-shadow']),
  '.MuiCardActionArea-root:hover &, .Mui-focusVisible &': {
    backgroundColor: theme.palette.primary.dark,
    boxShadow: `0 0 0 ${theme.spacing(1.5)} ${alpha(
      theme.palette.primary.main,
      0.14
    )}`
  },
  '@media (prefers-reduced-motion: reduce)': {
    transition: 'none'
  }
}));

// A tile's rendered width depends on the container *and* on how many columns
// ThumbnailsGrid derives from the image count, so no call site can state it as
// a media query. `sizes="auto"` has the browser measure it instead — it needs
// `loading="lazy"`, which these images have. The rest is the fallback for
// engines without `auto` support.
const DEFAULT_SIZES = 'auto, (max-width: 599px) 100vw, 400px';

// Only engages in single-column layouts: a card in the documents grid is
// shorter than this at any sensible track width.
const DEFAULT_MAX_HEIGHT = 340;

const MediaThumbnail = ({
  src,
  srcSet,
  href,
  fallback,
  sizes = DEFAULT_SIZES,
  maxHeight = DEFAULT_MAX_HEIGHT,
  objectFit = 'cover',
  useNaturalRatio = false,
  alt,
  onClick,
  onImageError,
  badge = null,
  isPdf = false,
  isSvg = false,
  isModel = false,
  isVideo = false,
  isPanorama = false
}) => {
  const { formatMessage } = useIntl();
  const badgeDescriptionId = useId();
  let thumbnailBadge = badge;
  if (isModel) {
    thumbnailBadge = {
      icon: <ViewInAr fontSize="small" />,
      label: '3D',
      description: formatMessage({ id: 'View in 3D' }),
      testId: 'model-thumbnail-badge'
    };
  } else if (isPanorama && !isVideo) {
    thumbnailBadge = {
      icon: <ThreeSixty fontSize="small" />,
      label: '360°',
      description: formatMessage({ id: 'panorama.view' }),
      testId: 'panorama-thumbnail-badge'
    };
  }
  const FallbackIcon = isModel ? ViewInAr : Description;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const Fallback = isVideo ? VideoFallback : FallbackIconWrapper;

  const [aspectRatio, setAspectRatio] = useState(null);
  const handleLoad = ({ currentTarget }) => {
    const { naturalWidth, naturalHeight } = currentTarget;
    // With sizes="auto", Firefox rounds natural dimensions to the tile's
    // current width. Feeding each new ratio back into flex makes the row jitter.
    if (
      useNaturalRatio &&
      aspectRatio === null &&
      naturalWidth &&
      naturalHeight
    ) {
      // Keep a usable touch target for panoramas and exceptionally tall scans.
      setAspectRatio(Math.min(2, Math.max(0.6, naturalWidth / naturalHeight)));
    }
    setLoading(false);
  };

  const handleError = () => {
    setLoading(false);
    setError(true);
    onImageError?.();
  };

  return (
    <ThumbnailCard
      $maxHeight={maxHeight}
      $aspectRatio={useNaturalRatio ? (aspectRatio ?? 4 / 3) : undefined}>
      <CardActionArea
        component={href ? AppLink : 'button'}
        href={href}
        target={href ? '_blank' : undefined}
        title={href ? alt : undefined}
        aria-haspopup={href ? 'dialog' : undefined}
        onClick={href ? event => openFilePreview(event, onClick) : onClick}
        aria-describedby={thumbnailBadge ? badgeDescriptionId : undefined}
        aria-label={
          isVideo
            ? formatMessage({ id: 'media.openVideo' }, { name: alt })
            : alt
        }
        sx={{
          height: '100%',
          '&:focus-visible': {
            outline: '3px solid',
            outlineColor: 'primary.main',
            outlineOffset: -3,
            '&::after': {
              content: '""',
              position: 'absolute',
              inset: 3,
              border: '2px solid',
              borderColor: 'common.white',
              pointerEvents: 'none'
            }
          }
        }}>
        {error || !src ? (
          (fallback ?? (
            <Fallback>
              {isVideo ? (
                <VideoPlayControl>
                  <PlayArrow sx={{ fontSize: 40 }} />
                </VideoPlayControl>
              ) : (
                <FallbackIcon color="action" fontSize="large" />
              )}
            </Fallback>
          ))
        ) : (
          <>
            {loading && (
              <Skeleton
                variant="rectangular"
                width="100%"
                height="100%"
                animation="wave"
                sx={{ position: 'absolute', inset: 0 }}
              />
            )}
            {isVideo && (
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}>
                <PlayCircleOutline
                  sx={{
                    fontSize: 64,
                    color: 'white',
                    filter: 'drop-shadow(0 1px 3px black)'
                  }}
                />
              </Box>
            )}
            <ThumbnailImage
              src={src}
              srcSet={srcSet}
              sizes={sizes}
              alt={alt}
              loading="lazy"
              onLoad={handleLoad}
              onError={handleError}
              style={{
                objectFit: isModel || isSvg ? 'contain' : objectFit,
                backgroundColor: isPdf || isSvg ? 'white' : undefined,
                opacity: loading ? 0 : 1,
                transition: 'opacity 0.3s'
              }}
            />
          </>
        )}
        {thumbnailBadge && (
          <>
            <Box component="span" id={badgeDescriptionId} hidden>
              {thumbnailBadge.description ?? thumbnailBadge.label}
            </Box>
            <Box
              component="span"
              data-testid={thumbnailBadge.testId}
              aria-hidden="true"
              sx={{
                position: 'absolute',
                bottom: theme => theme.spacing(1),
                right: theme => theme.spacing(1),
                zIndex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                px: 0.75,
                py: 0.25,
                borderRadius: 1,
                bgcolor: 'rgba(0, 0, 0, 0.75)',
                color: 'common.white',
                pointerEvents: 'none',
                maxWidth: 'calc(100% - 1rem)',
                ...(badge && { '@media print': { display: 'none' } })
              }}>
              {thumbnailBadge.icon}
              <Typography component="span" variant="caption">
                {thumbnailBadge.label}
              </Typography>
            </Box>
          </>
        )}
      </CardActionArea>
    </ThumbnailCard>
  );
};

MediaThumbnail.propTypes = {
  src: PropTypes.string,
  srcSet: PropTypes.string,
  href: PropTypes.string,
  fallback: PropTypes.node,
  sizes: PropTypes.string,
  maxHeight: PropTypes.number,
  useNaturalRatio: PropTypes.bool,
  objectFit: PropTypes.oneOf(['cover', 'contain']),
  alt: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  onImageError: PropTypes.func,
  badge: PropTypes.shape({
    icon: PropTypes.node.isRequired,
    label: PropTypes.string.isRequired,
    description: PropTypes.string,
    testId: PropTypes.string
  }),
  isPdf: PropTypes.bool,
  isSvg: PropTypes.bool,
  isModel: PropTypes.bool,
  isVideo: PropTypes.bool,
  isPanorama: PropTypes.bool
};

export const GalleryThumbnail = ({
  file,
  maxHeight,
  useNaturalRatio,
  onClick
}) => {
  const { formatMessage } = useIntl();
  const { src, srcSet } = getMediaThumbnailSources(file);
  return (
    <MediaThumbnail
      src={src}
      srcSet={srcSet}
      alt={
        decodeFileName(file.fileName) ||
        file.documentTitle ||
        formatMessage({ id: 'Image' })
      }
      isSvg={isSvgFile(file.fileName)}
      isVideo={isVideoFile(file.fileName)}
      isModel={isModelFile(file.fileName)}
      isPanorama={file.isPanorama === true}
      maxHeight={maxHeight}
      useNaturalRatio={useNaturalRatio}
      onClick={onClick}
    />
  );
};

GalleryThumbnail.propTypes = {
  file: FilePropTypes.isRequired,
  maxHeight: PropTypes.number,
  useNaturalRatio: PropTypes.bool,
  onClick: PropTypes.func.isRequired
};

export default MediaThumbnail;
