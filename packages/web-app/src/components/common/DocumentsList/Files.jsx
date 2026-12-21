import { useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Box, Button, ListItem } from '@mui/material';
import { styled } from '@mui/material/styles';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import {
  getMediaThumbnailSources,
  isAudioFile,
  isGalleryFile,
  isModelFile,
  isVideoFile
} from '@/utils/mediaUtils';
import MediaThumbnail, { ThumbnailsGrid } from './MediaThumbnail';
import MediaLightbox from './MediaLightbox';
import { useExpandableList } from './useExpandableList';
import { decodeFileName, isSvgFile } from './utils/imageUtils';
import { getFileMarker } from './utils/fileIcons';
import { ThumbnailsPropTypes } from '../../../types/document.type';

const FileListItem = styled(ListItem)`
  margin: 0;
  & > * {
    margin: 0;
  }
  padding: 0;
`;

const NARROW_LIMIT = 4;
const WIDE_LIMIT = 12;
const WIDE_CONTAINER = '@container (min-width: 48rem)';

const AttachmentGrid = ({ children, count, documentTitle }) => {
  const { formatMessage } = useIntl();
  const { expanded, listId, listRef, handleToggle } = useExpandableList();
  return (
    <Box sx={{ containerType: 'inline-size', mt: 0.75 }}>
      <Box
        id={listId}
        ref={listRef}
        sx={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fill, minmax(min(100%, 15rem), 1fr))',
          gap: 0.75,
          ...(!expanded && {
            '@media screen': {
              [`& > :nth-child(n+${NARROW_LIMIT + 1})`]: { display: 'none' },
              [WIDE_CONTAINER]: {
                [`& > :nth-child(-n+${WIDE_LIMIT})`]: { display: 'flex' }
              }
            }
          })
        }}>
        {children}
      </Box>
      {count > NARROW_LIMIT && (
        <Button
          variant="text"
          size="small"
          aria-controls={listId}
          aria-expanded={expanded}
          aria-describedby={documentTitle ? `${listId}-title` : undefined}
          onClick={handleToggle}
          endIcon={
            <ExpandMore
              sx={{ transform: expanded ? 'rotate(180deg)' : undefined }}
            />
          }
          sx={{
            textTransform: 'none',
            mt: 0.5,
            width: { xs: '100%', sm: 'auto' },
            minHeight: 40,
            [WIDE_CONTAINER]: {
              display: count > WIDE_LIMIT ? 'inline-flex' : 'none'
            },
            '@media print': { display: 'none' }
          }}>
          {formatMessage({ id: expanded ? 'Show less' : 'Show more' })}
          {!expanded && (
            <>
              <Box
                component="span"
                sx={{ ml: 0.5, [WIDE_CONTAINER]: { display: 'none' } }}>
                {' '}
                (+{count - NARROW_LIMIT})
              </Box>
              {count > WIDE_LIMIT && (
                <Box
                  component="span"
                  sx={{
                    ml: 0.5,
                    display: 'none',
                    [WIDE_CONTAINER]: { display: 'inline' }
                  }}>
                  (+{count - WIDE_LIMIT})
                </Box>
              )}
            </>
          )}
        </Button>
      )}
      {count > NARROW_LIMIT && documentTitle && (
        <span hidden id={`${listId}-title`}>
          {documentTitle}
        </span>
      )}
    </Box>
  );
};

AttachmentGrid.propTypes = {
  children: PropTypes.node.isRequired,
  documentTitle: PropTypes.string,
  count: PropTypes.number.isRequired
};

const Files = ({
  files = [],
  compact = false,
  description,
  documentTitle,
  documentId,
  documentType,
  onMediaClick,
  mediaIndexOffset = 0
}) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  if (files.length === 0) return null;

  const mediaFiles = files.filter(file => isGalleryFile(file.fileName));
  const otherFiles = files.filter(file => !isGalleryFile(file.fileName));
  const links = otherFiles.map(file => {
    const name = decodeFileName(file.fileName);
    const isAudio =
      compact &&
      documentType === DocumentTypes.SOUND &&
      isAudioFile(file.fileName);
    return (
      <FileListItem
        key={file.completePath}
        dense
        component="div"
        sx={
          compact
            ? {
                minWidth: 0,
                flexDirection: 'column',
                alignItems: 'stretch',
                ...(isAudio && {
                  gridColumn: '1 / -1',
                  gap: 1,
                  [WIDE_CONTAINER]: {
                    flexDirection: 'row',
                    alignItems: 'center'
                  }
                })
              }
            : undefined
        }>
        <Button
          variant="text"
          size="small"
          target="_blank"
          rel="noopener noreferrer"
          href={file.completePath}
          sx={{
            textTransform: 'none',
            gap: 0.75,
            overflowWrap: 'anywhere',
            ...(compact && {
              justifyContent: 'flex-start',
              textAlign: 'start',
              px: 1,
              minHeight: 36,
              flexGrow: isAudio ? 0 : 1,
              border: 1,
              borderColor: 'divider',
              '@media (pointer: coarse)': { minHeight: 44 }
            })
          }}>
          {getFileMarker(file.fileName)}
          {name}
        </Button>
        {isAudio && (
          <Box
            component="audio"
            controls
            preload="none"
            src={file.completePath}
            aria-label={name}
            sx={{
              width: '100%',
              maxWidth: '26rem',
              minWidth: 0,
              '@media print': { display: 'none' }
            }}
          />
        )}
      </FileListItem>
    );
  });

  const handleThumbnailClick = index => {
    if (onMediaClick) {
      onMediaClick(mediaIndexOffset + index);
    } else {
      setLightboxIndex(index);
      setLightboxOpen(true);
    }
  };

  return (
    <>
      {mediaFiles.length > 0 && (
        <ThumbnailsGrid
          $count={mediaFiles.length}
          sx={
            compact
              ? {
                  mt: 1,
                  gridTemplateColumns:
                    'repeat(auto-fill, minmax(min(100%, 14rem), 1fr))'
                }
              : { mb: 1 }
          }>
          {mediaFiles.map((file, index) => {
            const isVideo = isVideoFile(file.fileName);
            const { src, srcSet } = getMediaThumbnailSources(file);
            return (
              <MediaThumbnail
                key={file.completePath}
                src={src}
                srcSet={srcSet}
                alt={decodeFileName(file.fileName)}
                isSvg={isSvgFile(file.fileName)}
                isVideo={isVideo}
                isPanorama={file.isPanorama === true}
                isModel={isModelFile(file.fileName)}
                onClick={() => handleThumbnailClick(index)}
              />
            );
          })}
        </ThumbnailsGrid>
      )}
      {compact && links.length > 0 ? (
        <AttachmentGrid count={links.length} documentTitle={documentTitle}>
          {links}
        </AttachmentGrid>
      ) : (
        links
      )}
      {/*
        Standalone callers keep a local gallery; DocumentsList supplies the
        shared cross-document gallery callback instead.
      */}
      {!onMediaClick && mediaFiles.length > 0 && (
        <MediaLightbox
          open={lightboxOpen}
          onClose={() => setLightboxOpen(false)}
          media={
            documentId
              ? mediaFiles.map(file => ({ ...file, documentId, documentType }))
              : mediaFiles
          }
          initialIndex={lightboxIndex}
          description={description}
          documentTitle={documentTitle}
        />
      )}
    </>
  );
};

Files.propTypes = {
  compact: PropTypes.bool,
  files: PropTypes.arrayOf(
    PropTypes.shape({
      fileName: PropTypes.string.isRequired,
      completePath: PropTypes.string.isRequired,
      isPanorama: PropTypes.bool,
      thumbnails: ThumbnailsPropTypes
    })
  ),
  description: PropTypes.string,
  documentTitle: PropTypes.string,
  documentId: PropTypes.number,
  documentType: PropTypes.string,
  onMediaClick: PropTypes.func,
  mediaIndexOffset: PropTypes.number
};

export default Files;
