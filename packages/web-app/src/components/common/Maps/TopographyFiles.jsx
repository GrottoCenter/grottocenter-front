import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import DownloadIcon from '@mui/icons-material/Download';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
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
  isTopographyPdf,
  isTopographySheet,
  supportsDrawingPoints
} from '@/utils/topography';

const TopographyFiles = ({
  files,
  onExplore,
  previewLimit = 2,
  maxHeight = 300
}) => {
  const { formatMessage } = useIntl();
  const sheets = [];
  const attachments = [];
  files.forEach((file, index) => {
    const name =
      decodeFileName(file.fileName) ||
      formatMessage({ id: 'topography.fileNumber' }, { number: index + 1 });
    const group = isTopographySheet(file) ? sheets : attachments;
    group.push({ file, name });
  });
  const hasHiddenSheets = sheets.length > previewLimit;
  const sheetCount = hasHiddenSheets
    ? formatMessage({ id: 'topography.sheetCount' }, { count: sheets.length })
    : null;
  const previews = sheets.map(({ file, name }, index) => {
    const key = JSON.stringify([file.id, file.completePath]);
    const badgeLabel = index === previewLimit - 1 && sheetCount;
    const pointLabel =
      supportsDrawingPoints(file) && file.pointCount != null
        ? `${formatMessage({ id: 'Points' })} (${file.pointCount})`
        : '';
    const label = [pointLabel, badgeLabel].filter(Boolean).join(' · ');
    const thumbnail = getTopographyPreview(file);
    const isPdf = isTopographyPdf(file);
    if (!isPdf && !thumbnail.src) {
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
          {label && ` · ${label}`}
        </Button>
      );
    }
    return (
      <MediaThumbnail
        key={key}
        src={thumbnail.src}
        srcSet={thumbnail.srcSet}
        href={isPdf ? file.completePath : undefined}
        fallback={
          isPdf ? (
            <Box
              component="span"
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                bgcolor: 'action.hover',
                color: 'text.primary',
                gap: 1,
                px: 2,
                pb: badgeLabel ? 3 : 0
              }}>
              <PictureAsPdfIcon sx={{ color: 'error.dark', fontSize: 48 }} />
              <Typography
                component="span"
                variant="body2"
                align="center"
                sx={{
                  overflowWrap: 'anywhere',
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: 2,
                  overflow: 'hidden'
                }}>
                {name}
              </Typography>
            </Box>
          ) : undefined
        }
        sizes="(max-width: 600px) 90vw, 42vw"
        objectFit="contain"
        isSvg={isSvgFile(file.fileName)}
        alt={name}
        onClick={() => onExplore(file)}
        maxHeight={maxHeight}
        badge={
          label
            ? {
                icon: pointLabel ? (
                  <PlaceOutlined fontSize="small" />
                ) : (
                  <LayersOutlined fontSize="small" />
                ),
                label,
                testId: 'topography-thumbnail-badge'
              }
            : null
        }
      />
    );
  });

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      {sheets.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            alignItems: 'start',
            gridTemplateColumns: `repeat(${Math.min(sheets.length, previewLimit)}, minmax(0, 1fr))`
          }}>
          {previews.slice(0, previewLimit)}
          {hasHiddenSheets && (
            <Box
              sx={{ display: 'none', '@media print': { display: 'contents' } }}>
              {previews.slice(previewLimit)}
            </Box>
          )}
        </Box>
      )}
      {attachments.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            alignItems: 'start',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(min(100%, 200px), 1fr))'
          }}>
          {attachments.map(({ file, name }) => {
            const downloadLabel = formatMessage(
              { id: 'topography.downloadFile' },
              { name }
            );
            return (
              <Box
                key={JSON.stringify([file.id, file.completePath])}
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
      )}
    </Box>
  );
};

TopographyFiles.propTypes = {
  files: PropTypes.arrayOf(FilePropTypes).isRequired,
  previewLimit: PropTypes.oneOf([1, 2]),
  maxHeight: PropTypes.number,
  onExplore: PropTypes.func.isRequired
};

export default TopographyFiles;
