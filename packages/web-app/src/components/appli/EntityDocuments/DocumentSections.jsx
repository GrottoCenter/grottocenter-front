import { useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography
} from '@mui/material';
import CollectionsOutlined from '@mui/icons-material/CollectionsOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import MapOutlined from '@mui/icons-material/MapOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import MoreHoriz from '@mui/icons-material/MoreHoriz';
import Linkify from 'linkify-react';
import AppLink from '@/components/common/AppLink';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import CopyToClipboardIconButton from '@/components/common/CopyToClipboardIconButton';
import DocumentValidationBadge from '@/components/common/DocumentValidationBadge';
import DocumentSortSelect from '@/components/common/DocumentSortSelect';
import Files from '@/components/common/DocumentsList/Files';
import MediaThumbnail from '@/components/common/DocumentsList/MediaThumbnail';
import TopographyFiles from '@/components/common/Maps/TopographyFiles';
import { decodeFileName } from '@/components/common/DocumentsList/utils/imageUtils';
import { useOnlineStatus } from '@/hooks';
import { DocumentChildPropTypes, FilePropTypes } from '@/types/document.type';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import { getDocumentAuthorName } from '@/utils/documentAuthor';
import {
  formatDocumentReference,
  getArticleMetadata
} from '@/utils/documentReference';
import { DOCUMENT_SORT_ORDERS, sortDocuments } from '@/utils/documentSort';
import {
  getMediaThumbnailSources,
  isGalleryFile,
  isVideoFile
} from '@/utils/mediaUtils';
import { getEntityGallery, isMediaDocumentType } from '@/utils/entityGallery';
import { findDocumentPdfUrl } from '@/utils/pdfUrl';
import {
  getDocumentFiles,
  getDocumentWebUrl,
  isTopographyPdf
} from '@/utils/topography';
import linkifyOptions from '@/helpers/linkifyOptions';
import PublicationAccess from './PublicationAccess';

const GALLERY_LIMIT = 10;

const PUBLICATION_TYPES = new Set([
  DocumentTypes.ARTICLE,
  DocumentTypes.REPORT,
  DocumentTypes.BOOK,
  DocumentTypes.ISSUE,
  DocumentTypes.COLLECTION,
  DocumentTypes.TEXT
]);
const documentUrl = id => `/ui/documents/${id}`;

const classify = type => {
  if (type === DocumentTypes.TOPOGRAPHIC_DRAWING) return 'topographies';
  if (isMediaDocumentType(type)) return 'media';
  if (PUBLICATION_TYPES.has(type)) return 'publications';
  return 'other';
};

const DocumentTitle = ({ document, onUnlink, metadata, actions, year }) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const [menu, setMenu] = useState(null);
  const [confirm, setConfirm] = useState(false);
  return (
    <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 0.5 }}>
      <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        <Stack
          direction="row"
          sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
          <Typography variant="h5" component="h4">
            <AppLink underline="hover" to={documentUrl(document.id)}>
              {document.title || formatMessage({ id: 'Document' })}
            </AppLink>
          </Typography>
          <DocumentValidationBadge
            validationStatus={document.validationStatus}
          />
        </Stack>
        {(metadata || year || document.isLinkedToCave) && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {year && (
              <Box
                component="span"
                sx={{ '@container (min-width: 640px)': { display: 'none' } }}>
                {year}
                {metadata || document.isLinkedToCave ? ' · ' : ''}
              </Box>
            )}
            {[
              metadata,
              document.isLinkedToCave &&
                formatMessage({ id: 'documents.linkedToCave' })
            ]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        )}
      </Box>
      <Stack
        direction="row"
        sx={{
          mt: -1,
          mb: -1,
          alignItems: 'center',
          '& .MuiIconButton-root': { width: 44, height: 44 },
          '@media print': { display: 'none' }
        }}>
        {actions}
        {onUnlink && !document.isLinkedToCave && (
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
        )}
      </Stack>
    </Stack>
  );
};
DocumentTitle.propTypes = {
  document: DocumentChildPropTypes.isRequired,
  onUnlink: PropTypes.func,
  metadata: PropTypes.string,
  year: PropTypes.string,
  actions: PropTypes.node
};

const Section = ({ icon, title, items, limit, renderItems, control }) => {
  const { formatMessage } = useIntl();
  const [expanded, setExpanded] = useState(false);
  if (!items.length) return null;
  const hasMore = items.length > limit;
  return (
    <Box component="section" sx={{ minWidth: 0, containerType: 'inline-size' }}>
      <Stack
        direction="row"
        sx={{
          gap: 1,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: 48,
          mb: control ? 0 : 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiIconButton-root': { width: 44, height: 44 }
        }}>
        <Typography
          component="h3"
          variant="h5"
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {icon}
          {title}
        </Typography>
        {control}
      </Stack>
      {renderItems(expanded || !hasMore ? items : items.slice(0, limit))}
      {!expanded && hasMore && (
        <>
          <Button
            variant="text"
            sx={{
              textTransform: 'none',
              mt: 1,
              minHeight: 44,
              '@media print': { display: 'none' }
            }}
            onClick={() => setExpanded(true)}>
            {formatMessage({ id: 'Show more' })}
          </Button>
          <Box sx={{ display: 'none', '@media print': { display: 'block' } }}>
            {renderItems(items.slice(limit))}
          </Box>
        </>
      )}
    </Box>
  );
};
Section.propTypes = {
  icon: PropTypes.node.isRequired,
  title: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.oneOfType([DocumentChildPropTypes, FilePropTypes])
  ).isRequired,
  limit: PropTypes.number.isRequired,
  renderItems: PropTypes.func.isRequired,
  control: PropTypes.node
};

const Summary = ({ description }) => {
  const { formatMessage } = useIntl();
  if (!description) return null;
  const text = (
    <Typography
      variant="body2"
      sx={{
        mt: 0.75,
        textWrap: 'pretty',
        maxWidth: '80ch',
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere'
      }}>
      <Linkify options={linkifyOptions}>{description}</Linkify>
    </Typography>
  );
  if (description.length <= 120) return text;
  return (
    <Box
      component="details"
      sx={{ '&[open] svg': { transform: 'rotate(180deg)' } }}>
      <Typography
        component="summary"
        variant="body2"
        sx={{
          cursor: 'pointer',
          color: 'primary.main',
          py: 0.75,
          display: 'flex',
          alignItems: 'center',
          width: 'fit-content',
          gap: 0.5,
          '&:hover': { textDecoration: 'underline' },
          '&::-webkit-details-marker': { display: 'none' }
        }}>
        {formatMessage({ id: 'Summary' })}
        <ExpandMore fontSize="small" />
      </Typography>
      {text}
    </Box>
  );
};
Summary.propTypes = {
  description: PropTypes.string
};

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
  const groups = { topographies: [], media: [], publications: [], other: [] };
  documents.forEach(document => groups[classify(document.type)].push(document));
  const topographies = sortDocuments(
    groups.topographies,
    DOCUMENT_SORT_ORDERS.PUBLICATION_DESC,
    locale
  );
  const publications = sortDocuments(
    groups.publications.map(document => ({
      ...document,
      datePublication:
        document.type === DocumentTypes.ARTICLE
          ? getArticleMetadata(document).publicationDate
          : document.datePublication
    })),
    sortOrder,
    locale
  );
  // Keep the gallery in API order, independently of the bibliography sort.
  const gallery = getEntityGallery(documents);
  const labels = {
    formatMessage,
    availableAt: formatMessage({ id: 'Available at:' }),
    online: formatMessage({ id: 'online' })
  };

  const metadata = document => {
    const article =
      document.type === DocumentTypes.ARTICLE
        ? getArticleMetadata(document)
        : null;
    const authors = [
      ...(document.authors ?? []).map(author =>
        getDocumentAuthorName(author, formatMessage)
      ),
      ...(document.authorsOrganization ?? []).map(author => author.name)
    ].filter(Boolean);
    return [
      document.type === DocumentTypes.TOPOGRAPHIC_DRAWING &&
        publicationYear(document),
      authors.join(', '),
      article?.publicationTitle ?? document.editor?.name,
      article?.issue,
      article?.pages
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const otherDocuments = [
    ...groups.media.filter(document => {
      const files = getDocumentFiles(document);
      return !files.length || files.some(file => !isGalleryFile(file.fileName));
    }),
    ...groups.other
  ];

  const references = publications
    .map(document => formatDocumentReference(document, labels))
    .filter(Boolean);

  const topographySection = (
    <Section
      icon={<MapOutlined fontSize="small" color="primary" />}
      title={formatMessage({ id: 'documents.topographies' })}
      items={topographies}
      limit={2}
      renderItems={items => (
        <Stack
          spacing={2}
          divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
          {items.map(document => {
            const files = getDocumentFiles(document);
            const pdfUrl = findDocumentPdfUrl(document);
            const displayFiles =
              pdfUrl && !files.some(file => file.completePath === pdfUrl)
                ? [
                    ...files,
                    {
                      fileName: new URL(pdfUrl).pathname.split('/').pop(),
                      completePath: pdfUrl
                    }
                  ]
                : files;
            return (
              <Stack key={document.id} spacing={1.5}>
                <DocumentTitle
                  document={document}
                  metadata={metadata(document)}
                  onUnlink={onUnlink}
                />
                <TopographyFiles
                  title={document.title}
                  files={displayFiles}
                  onExplore={file =>
                    onExplore(document.title, displayFiles, file)
                  }
                />
                <Summary description={document.description} />
                {getDocumentWebUrl(document) && !pdfUrl && (
                  <AppLink href={getDocumentWebUrl(document)}>
                    {formatMessage({ id: 'Open link' })}
                  </AppLink>
                )}
              </Stack>
            );
          })}
        </Stack>
      )}
    />
  );

  const gallerySection = (
    <Section
      icon={<CollectionsOutlined fontSize="small" color="primary" />}
      title={formatMessage({ id: 'documents.imagesAndVideos' })}
      items={gallery}
      limit={GALLERY_LIMIT}
      renderItems={items => (
        <Box
          data-testid="document-gallery"
          sx={{
            display: items.length === 2 ? 'flex' : 'grid',
            gap: 1,
            gridTemplateColumns: galleryColumns(items.length, 2),
            '@container (min-width: 27rem)': {
              gridTemplateColumns: galleryColumns(items.length, 3)
            },
            '@container (min-width: 40rem)': {
              gridTemplateColumns: galleryColumns(items.length, 4)
            },
            '@container (min-width: 54rem)': {
              gridTemplateColumns: galleryColumns(items.length, 5)
            },
            '@container (min-width: 68rem)': {
              gridTemplateColumns: galleryColumns(items.length, 6)
            },
            '@container (min-width: 90rem)': {
              gridTemplateColumns: galleryColumns(items.length, 8)
            }
          }}>
          {items.map((file, index) => {
            const { src, srcSet } = getMediaThumbnailSources(file);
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
                isVideo={isVideoFile(file.fileName)}
                onClick={() => onMediaClick(gallery, index)}
              />
            );
          })}
        </Box>
      )}
    />
  );

  const bibliography = (
    <Section
      icon={<MenuBookOutlined fontSize="small" color="primary" />}
      title={formatMessage({ id: 'Bibliography' })}
      items={publications}
      limit={10}
      control={
        publications.length > 1 && (
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              gap: 1,
              '@media print': { display: 'none' }
            }}>
            <DocumentSortSelect
              value={sortOrder}
              onChange={setSortOrder}
              excludeType
            />
            {references.length > 1 && (
              <CopyToClipboardIconButton
                successLabel={formatMessage({ id: 'Reference copied' })}
                errorLabel={formatMessage({ id: 'genericError' })}
                value={references.join('\n')}
                label={formatMessage({ id: 'documents.copyBibliography' })}
              />
            )}
          </Stack>
        )
      }
      renderItems={items =>
        items.map(document => {
          const reference = formatDocumentReference(document, labels);
          const files = getDocumentFiles(document);
          const directPdf =
            files.find(isTopographyPdf)?.completePath ??
            findDocumentPdfUrl(document);
          const year = publicationYear(document);
          return (
            <Box
              component="article"
              key={document.id}
              sx={{
                containerType: 'inline-size',
                '& + article': { borderTop: 1, borderColor: 'divider' },
                py: 1.75
              }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  alignItems: 'start',
                  '@container (min-width: 640px)': {
                    gridTemplateColumns: '5ch minmax(0, 1fr) auto',
                    columnGap: 2
                  }
                }}>
                <Typography
                  variant="h5"
                  component="span"
                  color="text.secondary"
                  sx={{
                    display: 'none',
                    fontVariantNumeric: 'tabular-nums',
                    '@container (min-width: 640px)': { display: 'block' }
                  }}>
                  {year}
                </Typography>
                <Box>
                  <DocumentTitle
                    document={document}
                    metadata={metadata(document)}
                    year={year}
                    onUnlink={onUnlink}
                    actions={
                      reference && (
                        <CopyToClipboardIconButton
                          successLabel={formatMessage({
                            id: 'Reference copied'
                          })}
                          errorLabel={formatMessage({ id: 'genericError' })}
                          value={reference}
                          label={formatMessage({ id: 'Copy reference' })}
                        />
                      )
                    }
                  />
                  <Summary description={document.description} />
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    maxWidth: '100%',
                    '@container (min-width: 640px)': {
                      mt: -1,
                      '&:not(:empty)': { width: 208 },
                      justifyContent: 'flex-end'
                    }
                  }}>
                  <PublicationAccess
                    document={document}
                    directPdf={directPdf}
                  />
                </Box>
              </Box>
              <Files
                files={files.filter(file => file.completePath !== directPdf)}
                documentId={document.id}
                documentType={document.type}
                description={document.description}
                documentTitle={document.title}
              />
            </Box>
          );
        })
      }
    />
  );

  const hasVisuals = topographies.length > 0 || gallery.length > 0;
  const hasBoth = topographies.length > 0 && gallery.length > 0;
  const isGalleryBesideBibliography =
    !topographies.length &&
    gallery.length > 0 &&
    gallery.length <= 2 &&
    publications.length > 0;
  return (
    <Stack spacing={3} sx={{ containerType: 'inline-size' }}>
      {hasVisuals && (
        <Box
          sx={{
            display: 'grid',
            columnGap: 3,
            rowGap: 2.5,
            alignItems: 'start',
            gridTemplateColumns: 'minmax(0, 1fr)',
            '@container (min-width: 720px)': {
              ...(hasBoth && {
                gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)'
              }),
              ...(isGalleryBesideBibliography && {
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)'
              })
            }
          }}>
          {topographySection}
          {gallerySection}
          {isGalleryBesideBibliography && bibliography}
        </Box>
      )}
      {!isGalleryBesideBibliography && bibliography}
      <Section
        icon={<DescriptionOutlined fontSize="small" color="primary" />}
        title={formatMessage({ id: 'documents.other' })}
        items={otherDocuments}
        limit={10}
        renderItems={items =>
          items.map(document => (
            <Box
              key={document.id}
              sx={{
                '& + div': { borderTop: 1, borderColor: 'divider' },
                py: 1.25
              }}>
              <DocumentTitle
                document={document}
                onUnlink={onUnlink}
                metadata={
                  isMediaDocumentType(document.type)
                    ? undefined
                    : formatMessage({ id: document.type || 'Document' })
                }
              />
              <Summary description={document.description} />
              <Files
                files={getDocumentFiles(document).filter(
                  file =>
                    !isMediaDocumentType(document.type) ||
                    !isGalleryFile(file.fileName)
                )}
                documentId={document.id}
                documentType={document.type}
                description={document.description}
                documentTitle={document.title}
                documentUrl={documentUrl(document.id)}
              />
              {getDocumentWebUrl(document) && (
                <AppLink href={getDocumentWebUrl(document)}>
                  {formatMessage({ id: 'Open link' })}
                </AppLink>
              )}
            </Box>
          ))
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
