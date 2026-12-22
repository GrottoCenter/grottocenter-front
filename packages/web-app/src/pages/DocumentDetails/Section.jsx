import { Children, useState, useMemo, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { EventAvailable, InsertDriveFile } from '@mui/icons-material';
import Linkify from 'linkify-react';

import TopographyFiles from '@/components/common/Maps/TopographyFiles';
import { useTopographyViewer } from '@/components/common/Maps/useTopographyViewer';
import {
  isTopographyImage,
  isTopographySheet,
  withLinkedPdf
} from '@/utils/topography';
import PdfPreview from '@/components/common/PdfPreview';
import ModelPreview from '@/components/common/ModelPreview';
import VideoPreview from '@/components/common/VideoPreview';
import { INFO_SECTION_DIVIDER_SX } from '@/components/common/InfoPanel';
import InfoSection from '@/components/common/InfoSection';
import {
  getMediaThumbnailSources,
  getVideoPoster,
  isAudioFile,
  isVideoFile
} from '@/utils/mediaUtils';
import MediaLightbox from '@/components/common/DocumentsList/MediaLightbox';
import MediaThumbnail, {
  ThumbnailsGrid
} from '@/components/common/DocumentsList/MediaThumbnail';
import { getFileMarker } from '@/components/common/DocumentsList/utils/fileIcons';
import { FilePropTypes } from '@/types/document.type';
import AppLink from '../../components/common/AppLink';
import linkifyOptions from '../../helpers/linkifyOptions';
import Property from '../../components/common/Properties/Property';
import {
  decodeFileName,
  getFileExtension,
  getThumbnailSources,
  isPreviewableImageFile,
  isSvgFile
} from '../../components/common/DocumentsList/utils/imageUtils';

// Takes the raw text and linkifies it itself. Callers used to pass
// `<Linkify>{description}</Linkify>`, which made `children` a truthy element
// even for an empty description: the guard below never fired and the component
// rendered an empty block that still counted as a flex child, adding a gap
// above the next section.
export const SummaryText = ({ children }) => {
  if (!children?.trim()) return null;
  return (
    <Typography component="div" variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
      <Linkify options={linkifyOptions}>{children}</Linkify>
    </Typography>
  );
};
SummaryText.propTypes = { children: PropTypes.string };

const PropertiesGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  columnGap: theme.spacing(1)
}));

const PropertyCell = styled('div', {
  shouldForwardProp: prop => prop !== 'fullWidth'
})(({ fullWidth }) => ({
  gridColumn: fullWidth ? '1 / -1' : 'auto',
  minWidth: 0
}));

export const DetailsList = ({
  children,
  title,
  reference = null,
  referenceTitle = null
}) => {
  const items = Children.toArray(children).filter(Boolean);
  if (items.length === 0 && !reference) return null;
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        '& > * + *': INFO_SECTION_DIVIDER_SX
      }}>
      {reference && (
        <Box component="section">
          <InfoSection title={referenceTitle} component="h2" titleVariant="h4">
            {reference}
          </InfoSection>
        </Box>
      )}
      {items.length > 0 && (
        <Box component={title ? 'section' : 'div'}>
          <InfoSection title={title} component="h2" titleVariant="h4">
            <PropertiesGrid>{items}</PropertiesGrid>
          </InfoSection>
        </Box>
      )}
    </Box>
  );
};
DetailsList.propTypes = {
  children: PropTypes.node,
  title: PropTypes.string,
  reference: PropTypes.node,
  referenceTitle: PropTypes.string
};

export const DetailItem = ({
  icon,
  label,
  value,
  url,
  secondary = false,
  fullWidth = false
}) => {
  if (value === null || value === undefined || value === '') return null;
  return (
    <PropertyCell fullWidth={fullWidth}>
      <Property
        icon={icon}
        label={label}
        value={value}
        url={url}
        secondary={secondary}
        flexBasis="100%"
      />
    </PropertyCell>
  );
};
DetailItem.propTypes = {
  icon: PropTypes.node,
  label: PropTypes.string,
  value: PropTypes.oneOfType([
    PropTypes.number,
    PropTypes.string,
    PropTypes.node
  ]),
  url: PropTypes.string,
  secondary: PropTypes.bool,
  fullWidth: PropTypes.bool
};

// The images *are* the document here, not entries in a list, so they get a
// taller cap than the documents list default — the ceiling VideoPreview below
// uses at `md`.
const DOCUMENT_IMAGE_MAX_HEIGHT = 600;

const AudioPreview = styled('audio')`
  width: 100%;
  display: block;
`;

const FileRow = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(0.75),
  padding: theme.spacing(0.5),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(0.5)
}));

export const EmptySection = ({ icon, message }) => (
  <Paper
    variant="outlined"
    sx={{
      p: 1,
      borderRadius: 2,
      bgcolor: 'grey.50',
      minHeight: { xs: 100, sm: 200 },
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 0.5,
      color: 'text.secondary'
    }}>
    {icon ?? <InsertDriveFile fontSize="large" color="disabled" />}
    <Typography variant="body2">{message}</Typography>
  </Paper>
);
EmptySection.propTypes = {
  icon: PropTypes.node,
  message: PropTypes.string.isRequired
};

export const EventDateSection = ({ date }) => {
  const { formatMessage } = useIntl();
  if (!date) return null;
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1,
        borderRadius: 2,
        bgcolor: 'grey.50',
        display: 'flex',
        alignItems: 'center',
        gap: 1
      }}>
      <EventAvailable sx={{ fontSize: 40, color: 'text.secondary' }} />
      <Box>
        <Typography
          variant="caption"
          sx={{
            color: 'text.secondary',
            display: 'block'
          }}>
          {formatMessage({ id: 'Event date' })}
        </Typography>
        <Typography variant="h5">{date}</Typography>
      </Box>
    </Paper>
  );
};
EventDateSection.propTypes = { date: PropTypes.string };

export const FilesSection = ({
  files,
  externalPdfUrl,
  topographyTitle,
  documentId
}) => {
  const { openTopography, topographyViewer } = useTopographyViewer();
  const { formatMessage } = useIntl();
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const closeActiveModel = useRef(null);
  const activateModel = close => {
    closeActiveModel.current?.();
    closeActiveModel.current = close;
    return () => {
      if (closeActiveModel.current === close) closeActiveModel.current = null;
    };
  };

  const fileList = useMemo(() => files ?? [], [files]);

  const isTopography = topographyTitle != null;
  const topographies = useMemo(
    () =>
      isTopography
        ? withLinkedPdf(fileList.filter(isTopographySheet), externalPdfUrl)
        : [],
    [fileList, isTopography, externalPdfUrl]
  );
  const opened = useRef(null);
  const { search: link } = useLocation();
  useEffect(() => {
    if (!documentId || !link || opened.current === link) return;
    const params = new URLSearchParams(link);
    const file = topographies.find(
      item => item.id && item.id === Number(params.get('file'))
    );
    if (!file) return;
    opened.current = link;
    openTopography(
      [{ id: documentId, title: topographyTitle, files: topographies }],
      file,
      Number(params.get('point')) || undefined
    );
  }, [documentId, link, topographies, topographyTitle, openTopography]);
  const images = useMemo(
    () =>
      fileList.filter(
        f =>
          isPreviewableImageFile(f.fileName) &&
          !(isTopography && isTopographyImage(f))
      ),
    [fileList, isTopography]
  );
  const pdfs = useMemo(
    () =>
      isTopography
        ? []
        : fileList.filter(f => getFileExtension(f.fileName) === '.pdf'),
    [fileList, isTopography]
  );
  const videos = useMemo(
    () => fileList.filter(f => isVideoFile(f.fileName)),
    [fileList]
  );
  const audios = useMemo(
    () => fileList.filter(f => isAudioFile(f.fileName)),
    [fileList]
  );
  const others = useMemo(
    () =>
      fileList.filter(
        f =>
          !isPreviewableImageFile(f.fileName) &&
          !isVideoFile(f.fileName) &&
          !isAudioFile(f.fileName) &&
          !(isTopography && isTopographySheet(f)) &&
          !['.pdf', '.glb'].includes(getFileExtension(f.fileName))
      ),
    [fileList, isTopography]
  );

  const models = useMemo(
    () => fileList.filter(f => getFileExtension(f.fileName) === '.glb'),
    [fileList]
  );

  if (fileList.length === 0 && topographies.length === 0) {
    if (externalPdfUrl) {
      return <PdfPreview src={externalPdfUrl} isExternal />;
    }
    return (
      <EmptySection
        message={formatMessage({ id: 'No files attached to this document.' })}
      />
    );
  }

  return (
    <Stack spacing={2}>
      {images.length > 0 && (
        <ThumbnailsGrid $count={images.length}>
          {images.map((file, idx) => {
            const { src, srcSet } = getThumbnailSources(file);
            return (
              <MediaThumbnail
                key={file.completePath}
                src={src}
                srcSet={srcSet}
                maxHeight={DOCUMENT_IMAGE_MAX_HEIGHT}
                alt={decodeFileName(file.fileName)}
                isSvg={isSvgFile(file.fileName)}
                isPanorama={file.isPanorama === true}
                onClick={() => setLightboxIndex(idx)}
              />
            );
          })}
        </ThumbnailsGrid>
      )}
      {topographies.length > 0 && (
        <TopographyFiles
          files={topographies}
          onExplore={file =>
            openTopography(
              [{ id: documentId, title: topographyTitle, files: topographies }],
              file
            )
          }
        />
      )}
      {topographyViewer}
      {pdfs.map(file => (
        <Box key={file.completePath}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 0.5
            }}>
            {getFileMarker(file.fileName)}
            <AppLink href={file.completePath}>
              {decodeFileName(file.fileName)}
            </AppLink>
          </Box>
          <PdfPreview src={file.completePath} />
        </Box>
      ))}
      {videos.map(file => (
        <Box key={file.completePath}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 0.5
            }}>
            {getFileMarker(file.fileName)}
            <AppLink href={file.completePath}>
              {decodeFileName(file.fileName)}
            </AppLink>
          </Box>
          <VideoPreview
            key={file.completePath}
            src={file.completePath}
            title={decodeFileName(file.fileName)}
            poster={getVideoPoster(file)}
            thumbnail={getMediaThumbnailSources(file)}
          />
        </Box>
      ))}
      {audios.map(file => (
        <Box key={file.completePath}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              mb: 0.5
            }}>
            {getFileMarker(file.fileName)}
            <AppLink href={file.completePath}>
              {decodeFileName(file.fileName)}
            </AppLink>
          </Box>
          <AudioPreview controls preload="metadata" src={file.completePath} />
        </Box>
      ))}
      {others.length > 0 && (
        <Stack spacing={0.5}>
          {others.map(file => (
            <FileRow key={file.completePath}>
              {getFileMarker(file.fileName)}
              <Box sx={{ flex: 1, minWidth: 0, wordBreak: 'break-word' }}>
                <AppLink href={file.completePath}>
                  {decodeFileName(file.fileName)}
                </AppLink>
              </Box>
            </FileRow>
          ))}
        </Stack>
      )}
      {models.map(file => (
        <Box key={file.completePath}>
          <FileRow sx={{ mb: 0.5 }}>
            {getFileMarker(file.fileName)}
            <AppLink
              href={file.completePath}
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {decodeFileName(file.fileName)}
            </AppLink>
          </FileRow>
          <ModelPreview
            src={file.modelPreviewUrl}
            originalSrc={file.completePath}
            onActivate={activateModel}
            title={decodeFileName(file.fileName)}
            poster={
              file.thumbnails?.large ||
              file.thumbnails?.medium ||
              file.thumbnails?.small
            }
          />
        </Box>
      ))}
      {images.length > 0 && (
        <MediaLightbox
          open={lightboxIndex !== null}
          onClose={() => setLightboxIndex(null)}
          media={images}
          initialIndex={lightboxIndex ?? 0}
        />
      )}
    </Stack>
  );
};
FilesSection.propTypes = {
  documentId: PropTypes.number,
  topographyTitle: PropTypes.string,
  files: PropTypes.arrayOf(FilePropTypes),
  externalPdfUrl: PropTypes.string
};
