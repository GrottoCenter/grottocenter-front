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
import Fullscreen from '@mui/icons-material/Fullscreen';
import FullscreenExit from '@mui/icons-material/FullscreenExit';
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
import { getMediaPoster, isVideoFile, isModelFile } from '@/utils/mediaUtils';
import useFullscreen from '@/hooks/useFullscreen';
import AppLink from '@/components/common/AppLink';
import { getDocumentTypeIcon } from '@/utils/documentTypeHelpers';
import { VISUALLY_HIDDEN } from '@/utils/visuallyHidden';
import FlatImagePreview from './FlatImagePreview';
import { decodeFileName, downloadFile } from './utils/imageUtils';
import { ThumbnailsPropTypes } from '../../../types/document.type';

const SHORT_LANDSCAPE =
  '(orientation: landscape) and (max-height: 500px) and (min-width: 480px)';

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

const Caption = styled(Box, {
  shouldForwardProp: prop => prop !== '$isVideo'
})(({ theme, $isVideo }) => ({
  display: 'flex',
  '&[hidden]': { display: 'none' },
  flexDirection: 'column',
  alignItems: 'center',
  gap: theme.spacing(0.5),
  width: '100%',
  maxHeight: '35%',
  overflowY: 'auto',
  overflowWrap: 'anywhere',
  textAlign: 'center',
  textShadow: '0 1px 3px rgba(0, 0, 0, 0.9)',
  pointerEvents: 'auto',
  touchAction: 'pan-y',
  zIndex: 2,
  padding: theme.spacing($isVideo ? 1.5 : 3, 2, 1.5),
  ...(!$isVideo && {
    background:
      'linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.65) 60%, transparent)',
    [`@media ${SHORT_LANDSCAPE}`]: {
      maxHeight: '23%',
      padding: theme.spacing(1.5, 2, 1)
    }
  })
}));

const CounterRow = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(1),
  paddingBottom: theme.spacing(1),
  flexShrink: 0,
  width: '100%',
  zIndex: 2,
  pointerEvents: 'none',
  '& button': { pointerEvents: 'auto' }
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
  const [captionPreference, setCaptionPreference] = useState(null);
  // Remember only the last successful lightweight URL, never decoded assets.
  const [lastPreview, setLastPreview] = useState(null);
  const {
    fullscreenRef,
    isFullscreen,
    canFullscreen,
    toggleFullscreen,
    exitFullscreen
  } = useFullscreen(open);
  const captionId = useId();
  const captionTitleId = useId();

  const { formatMessage } = useIntl();
  const isMobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  const isTouch = useMediaQuery('(pointer: coarse)');
  const isTouchLayout = isMobile || isTouch;
  const isShortLandscape = useMediaQuery(SHORT_LANDSCAPE);

  useEffect(() => {
    if (open) setCaptionPreference(null);
  }, [open]);

  const currentMedia = media[currentIndex];
  const isVideo = isVideoFile(currentMedia?.fileName);
  const isModel = isModelFile(currentMedia?.fileName);
  const isPanorama = !isVideo && !isModel && currentMedia?.isPanorama === true;
  const isInteractive = isModel || isPanorama;
  // On a short screen a stacked caption and navigation would put the
  // toolbar over the centre of the scene. Keep manual caption choices.
  const isCompactLandscape = isInteractive && isShortLandscape;
  const isCaptionVisible = captionPreference ?? !isCompactLandscape;
  const toggleCaption = useCallback(
    () => setCaptionPreference(!isCaptionVisible),
    [isCaptionVisible]
  );
  const hasMultipleMedia = media.length > 1;
  const hasFooterNavigation =
    isTouchLayout &&
    !isCompactLandscape &&
    (isVideo || isInteractive) &&
    hasMultipleMedia;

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

  const poster = getMediaPoster(currentMedia);
  const decodedFileName = decodeFileName(currentMedia.fileName);
  const captionTitle =
    currentMedia.documentTitle?.trim() ||
    documentTitle?.trim() ||
    (currentMedia.documentId
      ? formatMessage({ id: 'Document' })
      : decodedFileName);
  const DocumentIcon = getDocumentTypeIcon(currentMedia.documentType);
  const captionDescription = currentMedia.description || description;

  const captionToggleLabel = formatMessage({
    id: isCaptionVisible ? 'media.hideCaption' : 'media.showCaption'
  });
  const previousLabel = formatMessage({ id: 'media.previous' });
  const nextLabel = formatMessage({ id: 'media.next' });
  const fullscreenLabel = formatMessage({
    id: isFullscreen ? 'Exit full screen' : 'Full screen'
  });
  // A direct selection may start its preview. Browsing past a new GLB
  // must never start a potentially expensive download.
  let initialPreviewUrl;
  if (
    currentMedia.modelPreviewUrl &&
    lastPreview?.source === currentMedia.modelPreviewUrl
  ) {
    initialPreviewUrl = lastPreview.url;
  } else if (navigation.index === null) {
    initialPreviewUrl = currentMedia.modelPreviewUrl;
  }
  const footer = (
    <>
      <Caption
        $isVideo={isVideo}
        hidden={!isCaptionVisible}
        data-testid="lightbox-caption"
        id={captionId}
        role="group"
        aria-labelledby={captionTitleId}
        tabIndex={isCaptionVisible ? 0 : undefined}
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
              maxWidth: '85ch'
            }}>
            {captionDescription}
          </Typography>
        )}
      </Caption>
      {hasMultipleMedia && (
        <CounterRow
          sx={{
            bgcolor:
              !isVideo && isCaptionVisible ? 'rgba(0,0,0,0.85)' : 'transparent'
          }}>
          {hasFooterNavigation && (
            <OverlayButton
              aria-label={previousLabel}
              onClick={() => navigate(-1)}>
              <NavigateBefore />
            </OverlayButton>
          )}
          <Chip
            data-testid="lightbox-counter"
            size="small"
            sx={overlaySurface}
            aria-live="polite"
            aria-atomic="true"
            label={
              <>
                <span aria-hidden="true">
                  {currentIndex + 1} / {media.length}
                </span>
                <Box component="span" sx={VISUALLY_HIDDEN}>
                  {formatMessage(
                    { id: 'media.counter' },
                    { current: currentIndex + 1, total: media.length }
                  )}
                </Box>
              </>
            }
          />
          {hasFooterNavigation && (
            <OverlayButton aria-label={nextLabel} onClick={() => navigate(1)}>
              <NavigateNext />
            </OverlayButton>
          )}
        </CounterRow>
      )}
    </>
  );

  return (
    <LightboxDialog
      open={open}
      onClose={(_event, reason) => {
        if (reason === 'escapeKeyDown' && exitFullscreen()) return;
        onClose();
      }}
      fullScreen
      aria-label={decodedFileName}>
      <Box
        ref={fullscreenRef}
        data-testid="lightbox-stage"
        sx={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          overflow: 'hidden'
        }}>
        {isModel && open && (
          <ModelPreview
            key={JSON.stringify([
              currentMedia.modelPreviewUrl,
              currentMedia.completePath
            ])}
            src={currentMedia.modelPreviewUrl}
            originalSrc={currentMedia.completePath}
            title={decodedFileName}
            poster={poster}
            initialPreviewUrl={initialPreviewUrl}
            onPreviewChange={setLastPreview}
            footer={footer}
          />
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
                poster={poster}
              />
            )}
          </Box>
        ) : (
          isPanorama &&
          open && (
            <PanoramaPreview
              key={currentMedia.completePath}
              src={currentMedia.completePath}
              previewSrc={poster}
              title={captionTitle}
              footer={footer}
            />
          )
        )}

        {!isVideo && !isInteractive && (
          <FlatImagePreview
            imageKey={`${currentIndex}:${currentMedia.completePath}`}
            src={currentMedia.completePath}
            previewSrc={poster}
            alt={decodedFileName}
            isActive={open}
            onTap={toggleCaption}
            onSwipe={hasMultipleMedia ? navigate : undefined}
            previousPreview={getMediaPoster(
              media[(currentIndex + media.length - 1) % media.length]
            )}
            nextPreview={getMediaPoster(
              media[(currentIndex + 1) % media.length]
            )}
          />
        )}

        <TopBar data-testid="lightbox-actions">
          <Tooltip
            title={captionToggleLabel}
            slotProps={{ popper: { disablePortal: true } }}>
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
            onClose={onClose}>
            {(canFullscreen || isFullscreen) && (
              <Tooltip
                title={fullscreenLabel}
                slotProps={{ popper: { disablePortal: true } }}>
                <OverlayButton
                  data-testid="lightbox-fullscreen"
                  aria-label={fullscreenLabel}
                  onClick={toggleFullscreen}>
                  {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
                </OverlayButton>
              </Tooltip>
            )}
          </PreviewActions>
        </TopBar>

        {hasMultipleMedia && !hasFooterNavigation && (
          <Box
            sx={
              isTouchLayout && !isCompactLandscape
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

        {!isInteractive && footer}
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
