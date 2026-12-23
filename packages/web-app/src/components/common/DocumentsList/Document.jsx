import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Box,
  ListItem,
  Paper,
  ButtonGroup,
  Button,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { useState, useLayoutEffect, useRef } from 'react';
import Linkify from 'linkify-react';
import EntityId from '@/components/common/EntityId';
import { getDocumentDate } from '@/utils/documentDate';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import { isGalleryFile } from '@/utils/mediaUtils';
import { DocumentValidationStatusPropType } from '@/types/document.type';
import DocumentValidationBadge from '@/components/common/DocumentValidationBadge';
import DocumentTypeChip from '../DocumentTypeChip';
import AppLink from '../AppLink';
import DocumentTitle from './DocumentTitle';
import Files from './Files';
import { SnapshotButton } from '../../appli/Entry/Snapshots/UtilityFunction';
import DocumentUnlink from './DocumentUnlink';
import linkifyOptions from '../../../helpers/linkifyOptions';

const formatPublicationDate = (value, formatDate) => {
  const date = getDocumentDate(value);
  if (!date) return null;
  if (value.length === 4) return formatDate(date, { year: 'numeric' });
  if (value.length === 7)
    return formatDate(date, { month: 'long', year: 'numeric' });
  return formatDate(date, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

const Document = ({
  document,
  compact = false,
  hasSnapshotButton = false,
  onUnlink,
  onMediaClick,
  mediaIndexOffset = 0
}) => {
  const { formatMessage, formatDate } = useIntl();
  const theme = useTheme();
  const isMobileView = useMediaQuery(theme.breakpoints.down('sm'));
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const descriptionRef = useRef(null);
  const isImage =
    document.type === DocumentTypes.IMAGE ||
    document.type === DocumentTypes.STILL_IMAGE;
  const publicationDate =
    compact && !isImage
      ? formatPublicationDate(document.datePublication, formatDate)
      : null;
  // Media descriptions are shown in the lightbox. A report can include photos.
  const showDescription =
    document.description?.trim() &&
    ((compact && document.type === DocumentTypes.REPORT) ||
      !document.files?.some(file => isGalleryFile(file.fileName)));

  useLayoutEffect(() => {
    const el = descriptionRef.current;
    if (!el) return;
    setIsClamped(el.scrollHeight > el.clientHeight);
  }, [document.description, showDescription, publicationDate, isMobileView]);

  return (
    <ListItem
      disableGutters
      sx={{
        display: 'block'
      }}>
      <Paper
        variant="outlined"
        sx={{ p: 1, borderRadius: 2, bgcolor: 'grey.50' }}>
        {/* Header row: title + chip + actions */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 0.5
          }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 0.5,
              flex: 1,
              minWidth: 0
            }}>
            {compact ? (
              <DocumentTitle document={document} />
            ) : (
              <>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h4" component="div">
                    <AppLink to={`/ui/documents/${document.id}`}>
                      {document.title}
                    </AppLink>
                  </Typography>
                  <EntityId id={document.id} label={document.title} stacked />
                </Box>
                <DocumentTypeChip type={document.type} />
                <DocumentValidationBadge
                  validationStatus={document.validationStatus}
                />
              </>
            )}
          </Box>
          {compact && onUnlink && (
            <DocumentUnlink document={document} onUnlink={onUnlink} />
          )}
          {(hasSnapshotButton || (onUnlink && !compact)) && (
            <Box sx={{ flexShrink: 0 }}>
              <ButtonGroup
                color="primary"
                size="small"
                orientation={isMobileView ? 'vertical' : 'horizontal'}>
                {hasSnapshotButton && (
                  <SnapshotButton
                    color="primary"
                    variant="outlined"
                    id={document.id}
                    type="documents"
                    content={document}
                  />
                )}
                {onUnlink && !compact && (
                  <DocumentUnlink
                    grouped
                    document={document}
                    onUnlink={onUnlink}
                  />
                )}
              </ButtonGroup>
            </Box>
          )}
        </Box>

        {(publicationDate || showDescription) && (
          <Box
            sx={{
              mt: 0.5
            }}>
            <Typography
              ref={descriptionRef}
              variant="body2"
              sx={{
                whiteSpace: 'break-spaces',
                color: 'text.primary',
                ...(isMobileView &&
                  !descriptionExpanded && {
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical'
                  })
              }}>
              {publicationDate && (
                <Box
                  component="time"
                  dateTime={document.datePublication}
                  sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {publicationDate}
                </Box>
              )}
              {publicationDate && showDescription && ' — '}
              {showDescription && (
                <Linkify options={linkifyOptions}>
                  {document.description}
                </Linkify>
              )}
            </Typography>
            {isMobileView && isClamped && (
              <Button
                size="small"
                variant="text"
                endIcon={
                  descriptionExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />
                }
                sx={{
                  p: 0.25,
                  minWidth: 0,
                  textTransform: 'none'
                }}
                onClick={() => setDescriptionExpanded(e => !e)}>
                {formatMessage({
                  id: descriptionExpanded ? 'Show less' : 'Read more'
                })}
              </Button>
            )}
          </Box>
        )}

        {/* Files */}
        {document.files && (
          <Box
            sx={{
              mt: 0.5
            }}>
            <Files
              files={document.files}
              description={document.description}
              documentTitle={document.title}
              documentId={document.id}
              documentType={document.type}
              onMediaClick={onMediaClick}
              mediaIndexOffset={mediaIndexOffset}
            />
          </Box>
        )}
      </Paper>
    </ListItem>
  );
};

Document.propTypes = {
  compact: PropTypes.bool,
  hasSnapshotButton: PropTypes.bool,
  onUnlink: PropTypes.func,
  onMediaClick: PropTypes.func,
  mediaIndexOffset: PropTypes.number,
  document: PropTypes.shape({
    id: PropTypes.number,
    title: PropTypes.string,
    type: PropTypes.string,
    datePublication: PropTypes.string,
    validationStatus: DocumentValidationStatusPropType,
    description: PropTypes.string,
    files: Files.propTypes.files
  })
};

export default Document;
