import { useState, useEffect, useCallback, useId } from 'react';
import PropTypes from 'prop-types';
import {
  Box,
  Chip,
  Dialog,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { styled } from '@mui/material/styles';
import Info from '@mui/icons-material/Info';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import NavigateBefore from '@mui/icons-material/NavigateBefore';
import NavigateNext from '@mui/icons-material/NavigateNext';
import { useIntl } from 'react-intl';
import {
  OverlayButton,
  overlaySurface,
  PreviewActions
} from '@/components/common/MediaPreviewControls';
import VideoPreview from '@/components/common/VideoPreview';
import ModelPreview from '@/components/common/ModelPreview';
import PanoramaPreview from '@/components/common/PanoramaPreview';
import { getVideoPoster, isVideoFile, isModelFile } from '@/utils/mediaUtils';
import AppLink from '@/components/common/AppLink';
import { getDocumentTypeIcon } from '@/utils/documentTypeHelpers';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';
import FlatImagePreview from './FlatImagePreview';
import { decodeFileName, downloadFile } from './utils/imageUtils';
import { ThumbnailsPropTypes } from '../../../types/document.type';

const LightboxDialog = styled(Dialog)`
  .MuiDialog-paper {
    background-color: rgba(0, 0, 0, 0.95);
    margin: 0;
    max-width: 100%;
    max-height: 100%;
    width: 100%;
    height: 100%;
    border-radius: 0;
  }
`;

const NavButton = styled(OverlayButton)`
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;

  &.previous {
    left: 12px;
  }
  &.next {
    right: 12px;
  }

  @media (min-width: 600px) {
    &.previous {
      left: 24px;
    }
    &.next {
      right: 24px;
    }
  }
`;

const TopBar = styled(Box)`
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  gap: ${({ theme }) => theme.spacing(1)};
  padding: ${({ theme }) => theme.spacing(1.5)};
  z-index: 3;
`;

const BottomBar = styled(Box, {
  shouldForwardProp: prop => prop[0] !== '$'
})(({ theme, $isStacked, $isPanorama, $isCaptionVisible }) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  overflowWrap: 'anywhere',
  textAlign: 'center',
  zIndex: 2,
  opacity: $isCaptionVisible ? 1 : 0,
  ...($isPanorama && !$isCaptionVisible && { display: 'none' }),
  transition: theme.transitions.create('opacity', {
    duration: theme.transitions.duration.shorter
  }),
  '@media (prefers-reduced-motion: reduce)': {
    transition: 'none'
  },
  ...($isStacked
    ? {
        position: 'static',
        flexShrink: 0,
        display: $isCaptionVisible ? 'flex' : 'none',
        padding: theme.spacing(1.5, 2),
        maxHeight: '35%',
        overflowY: 'auto',
        pointerEvents: 'auto',
        background: 'none'
      }
    : {
        position: $isPanorama ? 'static' : 'absolute',
        bottom: 0,
        width: '100%',
        left: 0,
        right: 0,
        padding: theme.spacing(3, 2, 1.5),
        background: `linear-gradient(
          to top,
          rgba(0, 0, 0, 0.85) 0%,
          rgba(0, 0, 0, 0.65) 60%,
          transparent 100%
        )`,
        pointerEvents: 'none'
      }),
  ...($isPanorama && {
    minHeight: 0,
    maxHeight: '35%',
    overflowY: 'auto',
    overflowWrap: 'anywhere',
    pointerEvents: 'auto',
    touchAction: 'pan-y'
  }),
  // Keep labels legible even on bright pixels at the gradient's top edge.
  '& > *': {
    textShadow: '0 1px 3px rgba(0, 0, 0, 0.9)'
  }
}));

const MediaCounter = styled(Chip)(({ theme }) => ({
  position: 'absolute',
  bottom: theme.spacing(1.5),
  left: '50%',
  transform: 'translateX(-50%)',
  zIndex: 2,
  ...overlaySurface(theme),
  pointerEvents: 'none'
}));

const MediaLightbox = ({
  open,
  onClose,
  media,
  initialIndex = 0,
  description = null,
  documentTitle = null
}) => {
  const [navigation, setNavigation] = useState({
    open,
    initialIndex,
    index: null
  });
  // Reset before mounting a viewer so reopening never starts the previous GLB.
  if (navigation.open !== open || navigation.initialIndex !== initialIndex) {
    setNavigation({
      open,
      initialIndex,
      index: open ? null : navigation.index
    });
  }
  const currentIndex = navigation.index ?? initialIndex;
  const [isCaptionVisible, setIsCaptionVisible] = useState(true);
  const [modelActionsContainer, setModelActionsContainer] = useState(null);
  const captionId = useId();
  const captionTitleId = useId();

  const { formatMessage } = useIntl();
  const isMobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const isTouch = useMediaQuery('(pointer: coarse)');
  const isTouchLayout = isMobile || isTouch;
  const toggleCaption = useCallback(
    () => setIsCaptionVisible(visible => !visible),
    []
  );

  useEffect(() => {
    if (open) setIsCaptionVisible(true);
  }, [open]);

  const currentMedia = media[currentIndex];
  const isVideo = isVideoFile(currentMedia?.fileName);
  const isModel = isModelFile(currentMedia?.fileName);
  const isStacked = isVideo || isModel;
  const isPanorama = !isStacked && currentMedia?.isPanorama === true;
  const hasNonImages = media.some(
    file => isVideoFile(file.fileName) || isModelFile(file.fileName)
  );
  const hasMultipleMedia = media.length > 1;
  const hasFooterNavigation =
    isTouchLayout && (isStacked || isPanorama) && hasMultipleMedia;

  const navigate = useCallback(
    step => {
      setNavigation(prev => ({
        ...prev,
        index:
          ((prev.index ?? prev.initialIndex) + step + media.length) %
          media.length
      }));
    },
    [media.length]
  );

  useEffect(() => {
    const handleKeyDown = e => {
      if (!open || !hasMultipleMedia) return;
      if (e.target.closest?.('model-viewer')) return;
      // Arrow keys rotate the panorama only while focus is inside its viewer.
      if (
        isPanorama &&
        e.target.closest?.('[data-testid="panorama-preview"] [role="region"]')
      )
        return;
      // Arrow keys belong to the native video controls while they have focus.
      if (e.target instanceof HTMLVideoElement) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigate(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigate(1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, hasMultipleMedia, isPanorama, navigate]);

  if (!currentMedia) return null;

  const decodedFileName = decodeFileName(currentMedia.fileName);
  const captionTitle =
    currentMedia.documentTitle?.trim() ||
    documentTitle?.trim() ||
    (currentMedia.documentId
      ? formatMessage({ id: 'Document' })
      : decodedFileName);
  const DocumentIcon = getDocumentTypeIcon(currentMedia.documentType);
  const captionDescription = currentMedia.description || description;

  let captionLabelId;
  if (hasNonImages) {
    captionLabelId = isCaptionVisible
      ? 'media.hideCaption'
      : 'media.showCaption';
  } else {
    captionLabelId = isCaptionVisible
      ? 'Hide image caption'
      : 'Show image caption';
  }
  const captionToggleLabel = formatMessage({ id: captionLabelId });
  const mediaCounterLabel = hasMultipleMedia
    ? formatMessage(
        { id: hasNonImages ? 'media.counter' : 'Image {current} of {total}' },
        { current: currentIndex + 1, total: media.length }
      )
    : null;

  const previousLabel = formatMessage({
    id: hasNonImages ? 'media.previous' : 'Previous image'
  });
  const nextLabel = formatMessage({
    id: hasNonImages ? 'media.next' : 'Next image'
  });
  const footer = (
    <>
      <BottomBar
        $isStacked={isStacked}
        $isPanorama={isPanorama}
        $isCaptionVisible={isCaptionVisible}
        data-testid="lightbox-caption"
        id={captionId}
        role={isPanorama ? 'group' : undefined}
        aria-labelledby={isPanorama ? captionTitleId : undefined}
        tabIndex={isPanorama && isCaptionVisible ? 0 : undefined}
        aria-hidden={!isCaptionVisible}
        inert={!isCaptionVisible}>
        <Typography
          id={captionTitleId}
          variant="body2"
          sx={{ color: 'common.white', maxWidth: '100%' }}>
          {currentMedia.documentId ? (
            <AppLink
              to={`/ui/documents/${currentMedia.documentId}`}
              color="inherit"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                maxWidth: '100%',
                pointerEvents: 'auto',
                textUnderlineOffset: '0.2em',
                py: 0.5,
                '&:focus-visible': { outline: '2px solid currentColor' }
              }}>
              <DocumentIcon fontSize="small" />
              <Box component="span">{captionTitle}</Box>
            </AppLink>
          ) : (
            captionTitle
          )}
        </Typography>
        {captionDescription && (
          <Typography
            variant="caption"
            sx={{
              color: 'rgba(255,255,255,0.85)',
              maxWidth: '85ch',
              ...(!isPanorama && { overflowY: 'auto', maxHeight: '20dvh' }),
              pointerEvents: 'auto'
            }}>
            {captionDescription}
          </Typography>
        )}
        {hasMultipleMedia && !hasFooterNavigation && (
          <Typography
            variant="caption"
            sx={{ color: 'rgba(255,255,255,0.75)' }}>
            {mediaCounterLabel}
          </Typography>
        )}
      </BottomBar>
      {hasFooterNavigation && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            px: 1,
            pb: 1,
            flexShrink: 0,
            pointerEvents: 'auto',
            maxWidth: '100%',
            ...(isPanorama &&
              isCaptionVisible && {
                width: '100%',
                bgcolor: 'rgba(0, 0, 0, 0.85)'
              })
          }}>
          <OverlayButton
            aria-label={previousLabel}
            onClick={() => navigate(-1)}>
            <NavigateBefore />
          </OverlayButton>
          <MediaCounter
            size="small"
            label={mediaCounterLabel}
            sx={{ position: 'static', transform: 'none' }}
          />
          <OverlayButton aria-label={nextLabel} onClick={() => navigate(1)}>
            <NavigateNext />
          </OverlayButton>
        </Box>
      )}
      {!isCaptionVisible && hasMultipleMedia && !hasFooterNavigation && (
        <MediaCounter
          size="small"
          label={mediaCounterLabel}
          sx={
            isStacked || isPanorama
              ? {
                  position: 'static',
                  transform: 'none',
                  flexShrink: 0,
                  mb: 1.5
                }
              : undefined
          }
        />
      )}
    </>
  );

  return (
    <LightboxDialog
      open={open}
      onClose={onClose}
      fullScreen
      aria-label={decodedFileName}>
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: isStacked ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden'
        }}>
        {isModel && open && (
          <Box sx={{ width: '100%', flex: '1 1 0', minHeight: 0, pt: 9 }}>
            <ModelPreview
              src={currentMedia.modelPreviewUrl}
              originalSrc={currentMedia.completePath}
              title={decodedFileName}
              poster={getVideoPoster(currentMedia)}
              isLightbox
              autoStart={navigation.index === null}
              actionsContainer={modelActionsContainer}
            />
          </Box>
        )}
        {isVideo ? (
          <Box
            data-testid="lightbox-video-stage"
            sx={{
              width: '100%',
              flex: '1 1 0',
              minHeight: 0,
              px: isTouchLayout ? 1 : 10,
              pt: 9,
              pb: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
            {open && (
              <VideoPreview
                key={currentMedia.completePath}
                src={currentMedia.completePath}
                title={decodedFileName}
                poster={getVideoPoster(currentMedia)}
                isLightbox
              />
            )}
          </Box>
        ) : (
          isPanorama &&
          open && (
            <PanoramaPreview
              key={currentMedia.completePath}
              src={currentMedia.completePath}
              previewSrc={getVideoPoster(currentMedia)}
              title={captionTitle}
              footer={footer}
            />
          )
        )}

        {!isStacked && !isPanorama && (
          <FlatImagePreview
            imageKey={`${currentIndex}:${currentMedia.completePath}`}
            src={currentMedia.completePath}
            previewSrc={getVideoPoster(currentMedia)}
            alt={decodedFileName}
            isActive={open}
            onTap={toggleCaption}
            onSwipe={hasMultipleMedia ? navigate : undefined}
            previousPreview={getVideoPoster(
              media[(currentIndex + media.length - 1) % media.length]
            )}
            nextPreview={getVideoPoster(
              media[(currentIndex + 1) % media.length]
            )}
          />
        )}

        <TopBar data-testid="lightbox-actions">
          {isModel && (
            <Box ref={setModelActionsContainer} sx={{ display: 'contents' }} />
          )}
          <Tooltip title={captionToggleLabel}>
            <OverlayButton
              onClick={toggleCaption}
              data-testid="lightbox-caption-toggle"
              aria-label={captionToggleLabel}
              aria-expanded={isCaptionVisible}
              aria-controls={captionId}>
              {isCaptionVisible ? <Info /> : <InfoOutlined />}
            </OverlayButton>
          </Tooltip>
          <PreviewActions
            onDownload={() =>
              downloadFile(currentMedia.completePath, decodedFileName)
            }
            onClose={onClose}
          />
        </TopBar>

        {hasMultipleMedia && !hasFooterNavigation && (
          <Box
            sx={
              isTouchLayout
                ? { '& button:not(:focus-visible)': VISUALLY_HIDDEN }
                : undefined
            }>
            <NavButton
              className="previous"
              onClick={() => navigate(-1)}
              aria-label={previousLabel}
              size="large">
              <NavigateBefore fontSize="large" />
            </NavButton>
            <NavButton
              className="next"
              onClick={() => navigate(1)}
              aria-label={nextLabel}
              size="large">
              <NavigateNext fontSize="large" />
            </NavButton>
          </Box>
        )}

        {!isPanorama && footer}
      </Box>
    </LightboxDialog>
  );
};

MediaLightbox.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  media: PropTypes.arrayOf(
    PropTypes.shape({
      fileName: PropTypes.string.isRequired,
      completePath: PropTypes.string.isRequired,
      modelPreviewUrl: PropTypes.string,
      isPanorama: PropTypes.bool,
      thumbnails: ThumbnailsPropTypes,
      description: PropTypes.string,
      documentId: PropTypes.number,
      documentType: PropTypes.string,
      documentTitle: PropTypes.string
    })
  ).isRequired,
  initialIndex: PropTypes.number,
  description: PropTypes.string,
  documentTitle: PropTypes.string
};

export default MediaLightbox;
