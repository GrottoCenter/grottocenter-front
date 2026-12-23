import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Typography } from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import { useIntl } from 'react-intl';
import FileImage from '@/components/common/DocumentsList/FileImage';
import { FilePropTypes } from '@/types/document.type';
import { getEntranceThumbnailFrame } from '@/utils/entranceThumbnail';

const FeaturedImage = ({
  file,
  isDrawing,
  entranceName,
  onClick,
  onUnavailable
}) => {
  const { formatMessage } = useIntl();
  const [imageRatio, setImageRatio] = useState(3 / 4);
  const { ratio: frameRatio, objectFit } =
    getEntranceThumbnailFrame(imageRatio);
  const isPortrait = frameRatio < 1;
  const isLandscape = frameRatio > 1;
  const isCompact = Math.min(frameRatio, 1 / frameRatio) < 1 / 1.5;
  let widthLimit = '320px';
  let heightLimit = '176px';
  if (isLandscape) {
    widthLimit = 'var(--featured-landscape-width, 320px)';
    heightLimit = 'var(--featured-landscape-height, 176px)';
  }
  if (isPortrait) {
    widthLimit = 'var(--featured-portrait-width, 120px)';
    heightLimit = 'var(--featured-portrait-height, 160px)';
  }

  return (
    <ButtonBase
      data-testid="entrance-featured-image"
      data-photo-orientation={isPortrait ? 'portrait' : 'landscape'}
      onClick={onClick}
      aria-label={formatMessage({ id: 'featuredImage.openGallery' })}
      sx={{
        position: 'relative',
        width: `min(${widthLimit}, calc(${heightLimit} * ${frameRatio}))`,
        aspectRatio: frameRatio,
        maxWidth: '100%',
        maxHeight: heightLimit,
        // Keep extreme ratios reachable without cropping the image.
        minWidth: 24,
        minHeight: 24,
        '@media (pointer: coarse)': { minWidth: 44, minHeight: 44 },
        justifySelf: 'center',
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: 'action.hover',
        outline: '1px solid',
        outlineColor: 'divider',
        outlineOffset: -1,
        '&.Mui-focusVisible': {
          outline: '3px solid',
          outlineColor: 'primary.main',
          outlineOffset: 2
        }
      }}>
      <FileImage
        file={file}
        alt={entranceName}
        sizes="(min-width: 56rem) 224px, (max-width: 448px) 100vw, 448px"
        loading="eager"
        onLoad={({ currentTarget }) => {
          if (currentTarget.naturalWidth && currentTarget.naturalHeight) {
            setImageRatio(
              currentTarget.naturalWidth / currentTarget.naturalHeight
            );
          }
        }}
        onUnavailable={onUnavailable}
        sx={{
          display: 'block',
          width: '100%',
          height: '100%',
          borderRadius: 'inherit',
          objectFit
        }}
      />
      <Box
        data-testid="entrance-featured-image-badge"
        sx={{
          position: 'absolute',
          bottom: theme => theme.spacing(isCompact ? 0.5 : 1),
          right: theme => theme.spacing(isCompact ? 0.5 : 1),
          display: 'flex',
          p: isCompact ? 0.25 : 0.5,
          borderRadius: 1,
          bgcolor: 'rgba(0,0,0,0.55)',
          color: 'common.white'
        }}>
        {isDrawing && file.pointCount != null && (
          <Typography component="span" variant="caption" sx={{ mx: 0.5 }}>
            {formatMessage({ id: 'Points' })} ({file.pointCount})
          </Typography>
        )}
        <Visibility sx={{ fontSize: isCompact ? 14 : 20 }} />
      </Box>
    </ButtonBase>
  );
};

FeaturedImage.propTypes = {
  file: FilePropTypes.isRequired,
  isDrawing: PropTypes.bool,
  entranceName: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  onUnavailable: PropTypes.func.isRequired
};

export default FeaturedImage;
