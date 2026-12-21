import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import OpenInNew from '@mui/icons-material/OpenInNew';
import ExpandMore from '@mui/icons-material/ExpandMore';
import LinkOff from '@mui/icons-material/LinkOff';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import Linkify from 'linkify-react';
import AppLink from '@/components/common/AppLink';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import CopyToClipboardIconButton from '@/components/common/CopyToClipboardIconButton';
import { CountBadge } from '@/components/common/Layouts/Fixed/ScrollableContent';
import DocumentSortSelect from '@/components/common/DocumentSortSelect';
import Files from '@/components/common/DocumentsList/Files';
import { useExpandableList } from '@/components/common/DocumentsList/useExpandableList';
import MediaThumbnail from '@/components/common/DocumentsList/MediaThumbnail';
import TopographyFiles from '@/components/common/Maps/TopographyFiles';
import {
  decodeFileName,
  isSvgFile
} from '@/components/common/DocumentsList/utils/imageUtils';
import { useOnlineStatus } from '@/hooks';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { DocumentChildPropTypes, FilePropTypes } from '@/types/document.type';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import {
  formatDocumentReference,
  getArticleMetadata
} from '@/utils/documentReference';
import { DOCUMENT_SORT_ORDERS, sortDocuments } from '@/utils/documentSort';
import {
  getMediaThumbnailSources,
  isModelFile,
  isVideoFile
} from '@/utils/mediaUtils';
import { getEntityDocumentSections } from '@/utils/entityGallery';
import { findDocumentPdfUrl } from '@/utils/pdfUrl';
import {
  getDocumentWebUrl,
  getTopographyPreview,
  isTopographyPdf,
  isTopographySheet
} from '@/utils/topography';
import linkifyOptions from '@/helpers/linkifyOptions';
import DocumentTitle from './DocumentTitle';
import Publication from './Publication';

const GALLERY_LIMIT = 10;

const DocumentUnlink = ({ document, onUnlink, direct = false }) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const [menu, setMenu] = useState(null);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      {direct ? (
        <Tooltip title={formatMessage({ id: 'Unlink this document' })}>
          <IconButton
            color="error"
            size="small"
            disabled={!isOnline}
            aria-label={formatMessage({ id: 'Unlink this document' })}
            onClick={() => setConfirm(true)}
            sx={{
              width: 44,
              height: 44,
              my: -1,
              '@media print': { display: 'none' }
            }}>
            <LinkOff fontSize="small" />
          </IconButton>
        </Tooltip>
      ) : (
        <>
          <IconButton
            aria-label={formatMessage({
              id: 'Document management description'
            })}
            onClick={event => setMenu(event.currentTarget)}
            aria-haspopup="menu"
            aria-expanded={Boolean(menu)}>
            <MoreHoriz fontSize="small" />
          </IconButton>
          <Menu
            anchorEl={menu}
            open={Boolean(menu)}
            onClose={() => setMenu(null)}>
            <MenuItem
              disabled={!isOnline}
              onClick={() => {
                setMenu(null);
                setConfirm(true);
              }}>
              {formatMessage({ id: 'Unlink this document' })}
            </MenuItem>
          </Menu>
        </>
      )}
      <ConfirmationDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={formatMessage({ id: 'Unlink this document?' })}
        onConfirm={() => {
          setConfirm(false);
          if (isOnline) onUnlink(document);
        }}
        confirmLabel={formatMessage({ id: 'Yes' })}
        cancelLabel={formatMessage({ id: 'No' })}
        color="error">
        {formatMessage({
          id: 'Are you sure you want to unlink this document of this entity?'
        })}
      </ConfirmationDialog>
    </>
  );
};

DocumentUnlink.propTypes = {
  direct: PropTypes.bool,
  document: DocumentChildPropTypes.isRequired,
  onUnlink: PropTypes.func.isRequired
};

const DocumentHeader = ({ document, onUnlink, metadata }) => (
  <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 1 }}>
    <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
      <DocumentTitle document={document} />
      {metadata && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          {metadata}
        </Typography>
      )}
    </Box>
    {onUnlink && !document.isLinkedToCave && (
      <DocumentUnlink direct document={document} onUnlink={onUnlink} />
    )}
  </Stack>
);
DocumentHeader.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  onUnlink: PropTypes.func,
  metadata: PropTypes.string
};

const Section = ({
  title,
  items,
  limit,
  renderItems,
  getListSx,
  listTestId,
  control,
  sectionRef,
  showAllLabel
}) => {
  const { formatMessage, formatNumber } = useIntl();
  const { expanded, listId, listRef, handleToggle } = useExpandableList(limit);
  if (!items.length) return null;
  const hasMore = items.length > limit;
  const visible = expanded || !hasMore ? items : items.slice(0, limit);
  const label = expanded
    ? formatMessage({ id: 'Show less' })
    : (showAllLabel ??
      `${formatMessage({ id: 'Show more' })} (+${formatNumber(items.length - limit)})`);
  return (
    <Box
      component="section"
      ref={sectionRef}
      sx={{
        minWidth: 0,
        containerType: 'inline-size',
        '& :is(a, button)': { scrollMarginBlock: theme => theme.spacing(9) },
        '& h4 a:focus-visible, & > button:focus-visible': {
          outline: '2px solid',
          outlineColor: 'primary.main',
          outlineOffset: 2
        }
      }}>
      <Stack
        direction="row"
        sx={{
          gap: 1,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxSizing: 'content-box',
          minHeight: 'var(--document-heading-height, 2rem)',
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiIconButton-root': { width: 44, height: 44 }
        }}>
        <Typography
          component="h3"
          variant="h5"
          sx={{ display: 'flex', alignItems: 'center' }}>
          {title}
          <CountBadge count={items.length} />
        </Typography>
        {control}
      </Stack>
      <Box
        ref={listRef}
        id={listId}
        data-testid={listTestId}
        sx={getListSx?.(visible.length)}>
        {renderItems(visible)}
      </Box>
      {hasMore && (
        <>
          <Button
            variant="outlined"
            fullWidth
            aria-label={
              showAllLabel && !expanded ? label : `${label} — ${title}`
            }
            aria-expanded={expanded}
            aria-controls={listId}
            endIcon={
              <ExpandMore
                sx={{ transform: expanded ? 'rotate(180deg)' : undefined }}
              />
            }
            sx={{
              display: 'flex',
              maxWidth: { sm: '18rem' },
              mx: 'auto',
              mt: 1.5,
              minHeight: 44,
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: 'action.hover',
              '&:hover': { bgcolor: 'action.selected' },
              '@media print': { display: 'none' }
            }}
            onClick={handleToggle}>
            {label}
          </Button>
          {!expanded && (
            <Box sx={{ display: 'none', '@media print': { display: 'block' } }}>
              <Box sx={getListSx?.(items.length - limit)}>
                {renderItems(items.slice(limit))}
              </Box>
            </Box>
          )}
        </>
      )}
    </Box>
  );
};
Section.propTypes = {
  title: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.oneOfType([DocumentChildPropTypes, FilePropTypes])
  ).isRequired,
  limit: PropTypes.number.isRequired,
  sectionRef: PropTypes.func,
  showAllLabel: PropTypes.string,
  renderItems: PropTypes.func.isRequired,
  getListSx: PropTypes.func,
  listTestId: PropTypes.string,
  control: PropTypes.node
};

const PREVIEW_LINES = 3;

const SummaryPreview = ({ description }) => {
  const { formatMessage } = useIntl();
  const id = useId();
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  useLayoutEffect(() => {
    const node = ref.current;
    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(node).lineHeight);
      setHasMore(node.scrollHeight > PREVIEW_LINES * lineHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [description]);

  return (
    <>
      <Typography
        ref={ref}
        id={id}
        variant="body2"
        sx={{
          mt: 0.5,
          maxWidth: '115ch',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          ...(!expanded && {
            '@media screen': {
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: PREVIEW_LINES,
              overflow: 'hidden'
            }
          })
        }}>
        {/* Clipped links must not receive keyboard focus. */}
        {hasMore && !expanded ? (
          description
        ) : (
          <Linkify options={linkifyOptions}>{description}</Linkify>
        )}
      </Typography>
      {hasMore && (
        <Button
          variant="text"
          size="small"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded(open => !open)}
          endIcon={
            <ExpandMore
              sx={{ transform: expanded ? 'rotate(180deg)' : undefined }}
            />
          }
          sx={{
            px: 0,
            textTransform: 'none',
            '@media print': { display: 'none' }
          }}>
          {formatMessage({ id: expanded ? 'Show less' : 'Read more' })}
        </Button>
      )}
    </>
  );
};

SummaryPreview.propTypes = {
  description: PropTypes.string.isRequired
};

const normalizeText = text => text?.trim().replace(/\s+/g, ' ').toLowerCase();

// Balance the rows within the available panel width. For example, ten
// thumbnails on a desktop form two rows of five instead of seven and three.
const galleryColumns = (count, capacity) => {
  const rows = Math.ceil(count / capacity);
  return `repeat(${Math.ceil(count / rows)}, minmax(0, 1fr))`;
};

const publicationYear = document =>
  document.datePublication?.match(/\b\d{4}\b/)?.[0];

const DocumentSections = ({ documents, onUnlink, onMediaClick, onExplore }) => {
  const { formatMessage, locale } = useIntl();
  const [sortOrder, setSortOrder] = useState(
    DOCUMENT_SORT_ORDERS.PUBLICATION_DESC
  );
  const {
    gallery,
    topographies,
    publications: referencesToSort,
    otherDocuments
  } = getEntityDocumentSections(documents, locale);
  const documentsById = new Map(
    documents.map(document => [document.id, document])
  );
  const [topographyRef, topographyWidth] = useMeasuredWidth();
  const wideTopographies = topographyWidth >= 720;
  const isMobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const hasPairedTopographies = wideTopographies && topographies.length > 1;
  const previewLimit = topographies.length === 1 && !isMobile ? 2 : 1;
  const publications = sortDocuments(
    referencesToSort.map(document => ({
      ...document,
      datePublication:
        document.type === DocumentTypes.ARTICLE
          ? getArticleMetadata(document).publicationDate
          : document.datePublication
    })),
    sortOrder,
    locale
  );
  const labels = {
    formatMessage,
    availableAt: formatMessage({ id: 'Available at:' }),
    online: formatMessage({ id: 'online' })
  };

  const references = publications.map(
    document =>
      formatDocumentReference(document, labels) ||
      document.title?.trim() ||
      `${formatMessage({ id: 'Document' })} #${document.id}`
  );

  const topographySection = (
    <Section
      title={formatMessage({ id: 'documents.topographies' })}
      items={topographies}
      sectionRef={topographyRef}
      limit={wideTopographies ? 4 : 2}
      showAllLabel={formatMessage(
        { id: 'topography.showAll' },
        { count: topographies.length }
      )}
      getListSx={() => ({
        display: 'grid',
        mt: 1,
        gap: 2,
        gridTemplateColumns: hasPairedTopographies
          ? 'repeat(2, minmax(0, 1fr))'
          : 'minmax(0, 1fr)'
      })}
      renderItems={items =>
        items.map(document => {
          const { files } = document;
          const pdfUrl = findDocumentPdfUrl(document);
          return (
            <Box
              key={document.id}
              sx={{
                minWidth: 0,
                display: 'grid',
                gridRow: 'span 2',
                gridTemplateRows: 'subgrid',
                rowGap: 1,
                alignItems: 'start'
              }}>
              <Box>
                <DocumentHeader document={document} onUnlink={onUnlink} />
                {document.description?.trim() &&
                  normalizeText(document.description) !==
                    normalizeText(document.title) && (
                    <SummaryPreview description={document.description.trim()} />
                  )}
              </Box>
              <Stack spacing={1} sx={{ minWidth: 0 }}>
                {files.length > 0 && (
                  <TopographyFiles
                    files={files}
                    previewLimit={previewLimit}
                    maxHeight={hasPairedTopographies ? 240 : 300}
                    onExplore={file => onExplore(topographies, file)}
                  />
                )}
                {getDocumentWebUrl(document) && !pdfUrl && (
                  <AppLink href={getDocumentWebUrl(document)}>
                    {formatMessage({ id: 'Open link' })}
                  </AppLink>
                )}
              </Stack>
            </Box>
          );
        })
      }
    />
  );

  const gallerySection = (
    <Section
      title={formatMessage({ id: 'documents.gallery' })}
      items={gallery}
      limit={GALLERY_LIMIT}
      listTestId="document-gallery"
      getListSx={count => ({
        ...(count === 1 && { maxWidth: '28rem' }),
        mt: 1,
        display: count === 2 ? 'flex' : 'grid',
        gap: 1,
        gridTemplateColumns: galleryColumns(count, 2),
        ...(count !== 3 && {
          '@container (min-width: 27rem)': {
            gridTemplateColumns: galleryColumns(count, 3)
          }
        }),
        '@container (min-width: 40rem)': {
          gridTemplateColumns: galleryColumns(count, 4)
        },
        '@container (min-width: 54rem)': {
          gridTemplateColumns: galleryColumns(count, 5)
        },
        '@container (min-width: 68rem)': {
          gridTemplateColumns: galleryColumns(count, 6)
        },
        '@container (min-width: 90rem)': {
          gridTemplateColumns: galleryColumns(count, 8)
        },
        // A narrow three-photo gallery reads left to right without an empty cell.
        ...(count === 3 && {
          '@container (width < 40rem)': {
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, min(50%, 13.75rem))',
            '& > :first-child': {
              gridRow: 'span 2',
              aspectRatio: 'auto',
              contain: 'size',
              height: '100%'
            }
          }
        })
      })}
      renderItems={items =>
        items.map((file, index) => {
          const { src, srcSet } = getMediaThumbnailSources(file);
          const isModel = isModelFile(file.fileName);
          const modelDocument = isModel && documentsById.get(file.documentId);
          return (
            <MediaThumbnail
              key={JSON.stringify([
                file.documentId,
                file.id,
                file.completePath
              ])}
              src={src}
              srcSet={srcSet}
              useNaturalRatio={items.length === 2}
              maxHeight={items.length > 6 ? 220 : 340}
              alt={
                decodeFileName(file.fileName) ||
                file.documentTitle ||
                formatMessage({ id: 'Image' })
              }
              isPanorama={file.isPanorama === true}
              isSvg={isSvgFile(file.fileName)}
              isVideo={isVideoFile(file.fileName)}
              isModel={isModel}
              action={
                onUnlink && modelDocument && !modelDocument.isLinkedToCave ? (
                  <DocumentUnlink
                    document={modelDocument}
                    onUnlink={onUnlink}
                  />
                ) : null
              }
              onClick={() => onMediaClick(gallery, index)}
            />
          );
        })
      }
    />
  );

  const bibliography = (
    <Section
      title={formatMessage({ id: 'Bibliography' })}
      items={publications}
      limit={10}
      control={
        <Stack
          direction="row"
          sx={{
            alignItems: 'center',
            gap: 1,
            '@media print': { display: 'none' }
          }}>
          {publications.length > 1 && (
            <DocumentSortSelect
              value={sortOrder}
              onChange={setSortOrder}
              excludeType
            />
          )}
          <CopyToClipboardIconButton
            successLabel={formatMessage({ id: 'documents.bibliographyCopied' })}
            errorLabel={formatMessage({ id: 'genericError' })}
            value={references.join('\n')}
            label={formatMessage({ id: 'documents.copyBibliography' })}
          />
        </Stack>
      }
      renderItems={items =>
        items.map(document => (
          <Publication
            key={document.id}
            document={document}
            year={publicationYear(document)}
            unlinkAction={
              onUnlink &&
              !document.isLinkedToCave && (
                <DocumentUnlink
                  direct
                  document={document}
                  onUnlink={onUnlink}
                />
              )
            }
          />
        ))
      }
    />
  );

  // PDF placeholders occupy the same space as illustrated sheets.
  const illustratedRows = [
    topographies.slice(0, 2),
    topographies.slice(2, 4)
  ].filter(row =>
    row.some(({ files }) =>
      files
        .filter(isTopographySheet)
        .slice(0, previewLimit)
        .some(file => isTopographyPdf(file) || getTopographyPreview(file).src)
    )
  ).length;
  const isGalleryBesideDrawings =
    gallery.length > 0 &&
    ((illustratedRows === 1 && gallery.length <= 6) ||
      (illustratedRows === 2 && gallery.length >= 5));
  const isGalleryBesideBibliography =
    !isGalleryBesideDrawings &&
    gallery.length > 0 &&
    publications.length > 0 &&
    (gallery.length <= 2 || (gallery.length <= 4 && publications.length >= 2));
  // Two drawings need 720px together. Reserve a third of the row for photos.
  const needsWidePair = isGalleryBesideDrawings && topographies.length > 1;
  return (
    <Stack spacing={2} sx={{ containerType: 'inline-size' }}>
      {!isGalleryBesideDrawings && topographySection}
      {gallery.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: 'minmax(0, 1fr)',
            [`@container (min-width: ${needsWidePair ? 1096 : 720}px)`]: {
              '&:not(:has(> section > button[aria-expanded="true"]))': {
                ...(isGalleryBesideDrawings && {
                  gridTemplateColumns: needsWidePair
                    ? 'minmax(0, 2fr) minmax(0, 1fr)'
                    : 'minmax(0, 3fr) minmax(0, 2fr)'
                }),
                ...(isGalleryBesideBibliography && {
                  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)',
                  '--document-heading-height': '44px'
                })
              }
            }
          }}>
          {isGalleryBesideDrawings && topographySection}
          {gallerySection}
          {isGalleryBesideBibliography && bibliography}
        </Box>
      )}
      {!isGalleryBesideBibliography && bibliography}
      <Section
        title={formatMessage({ id: 'documents.other' })}
        items={otherDocuments}
        limit={10}
        renderItems={items =>
          items.map(document => {
            const { files } = document;
            const url = getDocumentWebUrl(document);
            return (
              <Box
                key={document.id}
                sx={{
                  '& + div': { borderTop: 1, borderColor: 'divider' },
                  py: 1.25,
                  '&:last-child': { pb: 0 }
                }}>
                <DocumentHeader
                  document={document}
                  onUnlink={onUnlink}
                  /*  */ metadata={document.editor?.name}
                />
                {document.description?.trim() && (
                  <SummaryPreview description={document.description.trim()} />
                )}
                <Files
                  compact
                  files={files}
                  documentId={document.id}
                  documentType={document.type}
                  description={document.description}
                  documentTitle={document.title}
                />
                {url && !files.some(file => file.completePath === url) && (
                  <AppLink
                    href={url}
                    variant="body2"
                    underline="hover"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      maxWidth: '100%',
                      overflowWrap: 'anywhere',
                      mt: 0.75
                    }}>
                    <OpenInNew fontSize="small" />
                    {new URL(url).hostname}
                  </AppLink>
                )}
              </Box>
            );
          })
        }
      />
    </Stack>
  );
};

DocumentSections.propTypes = {
  documents: PropTypes.arrayOf(DocumentChildPropTypes).isRequired,
  onUnlink: PropTypes.func,
  onMediaClick: PropTypes.func.isRequired,
  onExplore: PropTypes.func.isRequired
};

export default DocumentSections;
