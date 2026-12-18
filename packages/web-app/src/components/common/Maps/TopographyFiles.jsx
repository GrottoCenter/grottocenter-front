import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DownloadIcon from '@mui/icons-material/Download';
import { FilePropTypes } from '@/types/document.type';
import AppLink from '@/components/common/AppLink';
import MediaThumbnail from '@/components/common/DocumentsList/MediaThumbnail';
import {
  decodeFileName,
  downloadFile,
  isSvgFile
} from '@/components/common/DocumentsList/utils/imageUtils';
import {
  getTopographyPreview,
  isTopographyImage,
  isTopographyPdf
} from '@/utils/topography';

const TopographyFiles = ({ files, onExplore }) => {
  const { formatMessage } = useIntl();
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        alignItems: 'start',
        gridTemplateColumns:
          files.length > 2
            ? 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))'
            : 'repeat(auto-fit, minmax(min(100%, 132px), 1fr))'
      }}>
      {files.map((file, index) => {
        const name =
          decodeFileName(file.fileName) ||
          formatMessage({ id: 'topography.fileNumber' }, { number: index + 1 });
        const key = JSON.stringify([file.id, file.completePath]);
        if (isTopographyImage(file)) {
          const thumbnail = getTopographyPreview(file);
          if (!thumbnail.src) {
            return (
              <Button
                key={key}
                variant="outlined"
                onClick={() => onExplore(file)}
                sx={{
                  textTransform: 'none',
                  minHeight: 44,
                  overflowWrap: 'anywhere'
                }}>
                {formatMessage({ id: 'topography.open' })} · {name}
              </Button>
            );
          }
          return (
            <MediaThumbnail
              key={key}
              src={thumbnail.src}
              srcSet={thumbnail.srcSet}
              sizes="(max-width: 600px) 90vw, 42vw"
              objectFit="contain"
              isSvg={isSvgFile(file.fileName)}
              alt={name}
              onClick={() => onExplore(file)}
              maxHeight={300}
            />
          );
        }
        const downloadLabel = formatMessage(
          { id: 'topography.downloadFile' },
          { name }
        );
        return (
          <Box
            key={key}
            sx={{
              minWidth: 0,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              overflow: 'hidden',
              containerType: 'inline-size'
            }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                bgcolor: 'action.hover',
                px: 0.5,
                gap: 0.5
              }}>
              <AppLink
                href={file.completePath}
                target="_blank"
                title={name}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  p: 1,
                  overflowWrap: 'anywhere'
                }}>
                {isTopographyPdf(file) && <PictureAsPdfIcon fontSize="small" />}
                {name}
              </AppLink>
              <Tooltip title={downloadLabel}>
                <IconButton
                  aria-label={downloadLabel}
                  color="primary"
                  sx={{
                    minHeight: 44,
                    minWidth: 44,
                    gap: 0.5,
                    borderRadius: 1,
                    '@media print': { display: 'none' }
                  }}
                  onClick={() => downloadFile(file.completePath, name)}>
                  <DownloadIcon fontSize="small" />
                  <Typography
                    component="span"
                    variant="body2"
                    sx={{
                      display: 'none',
                      '@container (min-width: 320px)': { display: 'inline' }
                    }}>
                    {formatMessage({ id: 'Download' })}
                  </Typography>
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
};

TopographyFiles.propTypes = {
  files: PropTypes.arrayOf(FilePropTypes).isRequired,
  onExplore: PropTypes.func.isRequired
};

export default TopographyFiles;
