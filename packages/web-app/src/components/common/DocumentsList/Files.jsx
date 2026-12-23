import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Box, Button, ListItem } from '@mui/material';
import { styled } from '@mui/material/styles';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import { isAudioFile, isGalleryFile } from '@/utils/mediaUtils';
import { GalleryThumbnail, ThumbnailsGrid } from './MediaThumbnail';
import { useExpandableList } from './useExpandableList';
import { decodeFileName } from './utils/imageUtils';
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
  documentTitle,
  documentType,
  onMediaClick,
  mediaIndexOffset = 0
}) => {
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
          {mediaFiles.map((file, index) => (
            <GalleryThumbnail
              key={file.completePath}
              file={file}
              onClick={() => onMediaClick(mediaIndexOffset + index)}
            />
          ))}
        </ThumbnailsGrid>
      )}
      {compact && links.length > 0 ? (
        <AttachmentGrid count={links.length} documentTitle={documentTitle}>
          {links}
        </AttachmentGrid>
      ) : (
        links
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
  documentTitle: PropTypes.string,
  documentType: PropTypes.string,
  onMediaClick: PropTypes.func.isRequired,
  mediaIndexOffset: PropTypes.number
};

export default Files;
