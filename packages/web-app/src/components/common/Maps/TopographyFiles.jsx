import { useId, useState } from 'react';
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
  isSvgFile,
  openFilePreview
} from '@/components/common/DocumentsList/utils/imageUtils';
import {
  getTopographyPreview,
  isTopographyPdf,
  isTopographySheet,
  supportsDrawingPoints
} from '@/utils/topography';

const getFileKey = file => JSON.stringify([file.id, file.completePath]);

const TopographyFileRow = ({ file, name, onExplore, sheetCount }) => {
  const { formatMessage } = useIntl();
  const sheetCountId = useId();
  const downloadLabel = formatMessage(
    { id: 'topography.downloadFile' },
    { name }
  );

  return (
    <Box
      sx={{
        minWidth: 0,
        gridColumn: onExplore ? '1 / -1' : undefined,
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
          aria-haspopup={onExplore ? 'dialog' : undefined}
          aria-label={name}
          aria-describedby={sheetCount ? sheetCountId : undefined}
          onClick={
            onExplore ? event => openFilePreview(event, onExplore) : undefined
          }
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            p: 1,
            minWidth: 0,
            overflowWrap: 'anywhere'
          }}>
          {onExplore && <PictureAsPdfIcon fontSize="small" />}
          <Box component="span">
            {name}
            {sheetCount && (
              <Typography
                component="span"
                id={sheetCountId}
                variant="caption"
                sx={{ display: 'block' }}>
                {sheetCount}
              </Typography>
            )}
          </Box>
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
};

TopographyFileRow.propTypes = {
  file: FilePropTypes.isRequired,
  name: PropTypes.string.isRequired,
  onExplore: PropTypes.func,
  sheetCount: PropTypes.string
};

const TopographyFiles = ({
  files,
  onExplore,
  previewLimit = 2,
  maxHeight = 300
}) => {
  const { formatMessage } = useIntl();
  const [failedPreviews, setFailedPreviews] = useState(() => new Set());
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
    const key = getFileKey(file);
    const badgeLabel = index === previewLimit - 1 ? sheetCount : null;
    const pointLabel =
      supportsDrawingPoints(file) && file.pointCount != null
        ? `${formatMessage({ id: 'Points' })} (${file.pointCount})`
        : '';
    const label = [pointLabel, badgeLabel].filter(Boolean).join(' · ');
    const thumbnail = getTopographyPreview(file);
    const isPdf = isTopographyPdf(file);
    // A regenerated thumbnail has a new URL and can be tried again.
    const previewKey = isPdf
      ? JSON.stringify([key, thumbnail.src, thumbnail.srcSet])
      : key;
    if (isPdf && (!thumbnail.src || failedPreviews.has(previewKey))) {
      return {
        isCompact: true,
        element: (
          <TopographyFileRow
            key={key}
            file={file}
            name={name}
            onExplore={() => onExplore(file)}
            sheetCount={badgeLabel}
          />
        )
      };
    }

    if (!thumbnail.src) {
      return {
        element: (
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
        )
      };
    }
    const pdfBadge = {
      icon: <PictureAsPdfIcon fontSize="small" />,
      label: ['PDF', badgeLabel].filter(Boolean).join(' · '),
      description: [formatMessage({ id: 'Open PDF' }), badgeLabel]
        .filter(Boolean)
        .join(' · '),
      testId: 'topography-pdf-badge'
    };
    const drawingBadge = label
      ? {
          icon: pointLabel ? (
            <PlaceOutlined fontSize="small" />
          ) : (
            <LayersOutlined fontSize="small" />
          ),
          label,
          testId: 'topography-thumbnail-badge'
        }
      : null;
    return {
      element: (
        <MediaThumbnail
          key={previewKey}
          src={thumbnail.src}
          srcSet={thumbnail.srcSet}
          href={isPdf ? file.completePath : undefined}
          onImageError={
            isPdf
              ? () =>
                  setFailedPreviews(
                    previous => new Set([...previous, previewKey])
                  )
              : undefined
          }
          sizes="(max-width: 600px) 90vw, 42vw"
          objectFit="contain"
          isPdf={isPdf}
          isSvg={isSvgFile(file.fileName)}
          alt={name}
          onClick={() => onExplore(file)}
          maxHeight={maxHeight}
          badge={isPdf ? pdfBadge : drawingBadge}
        />
      )
    };
  });
  const visiblePreviews = previews.slice(0, previewLimit);
  const onScreenColumns = Math.max(
    1,
    visiblePreviews.filter(({ isCompact }) => !isCompact).length
  );
  const printColumns = Math.max(
    1,
    Math.min(
      previewLimit,
      previews.filter(({ isCompact }) => !isCompact).length
    )
  );

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      {sheets.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            alignItems: 'start',
            gridTemplateColumns: `repeat(${onScreenColumns}, minmax(0, 1fr))`,
            '@media print': {
              gridTemplateColumns: `repeat(${printColumns}, minmax(0, 1fr))`
            }
          }}>
          {visiblePreviews.map(({ element }) => element)}
          {hasHiddenSheets && (
            <Box
              sx={{ display: 'none', '@media print': { display: 'contents' } }}>
              {previews.slice(previewLimit).map(({ element }) => element)}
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
          {attachments.map(({ file, name }) => (
            <TopographyFileRow key={getFileKey(file)} file={file} name={name} />
          ))}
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
