import { lazy, Suspense, useCallback, useEffect, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Alert, Box, Button, Menu, MenuItem, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ArrowOutward from '@mui/icons-material/ArrowOutward';
import ArrowDropDown from '@mui/icons-material/ArrowDropDown';
import {
  overlayInteraction,
  overlaySurface,
  PreviewActions
} from '@/components/common/MediaPreviewControls';
import StandardDialog from '@/components/common/StandardDialog';
import LoadingIndicator from '@/components/common/LoadingIndicator';
import { isTopographyPdf, supportsDrawingPoints } from '@/utils/topography';
import { useFilePoints } from '@/hooks/queries/usePoints';
import AppLink from '@/components/common/AppLink';
import { FilePropTypes } from '@/types/document.type';
import {
  decodeFileName,
  downloadFile,
  isSvgFile
} from '@/components/common/DocumentsList/utils/imageUtils';

const TopographyMap = lazy(() => import('./TopographyMap'));
const TopographyPdf = lazy(() => import('./TopographyPdf'));

const toolbarPill = theme => ({
  ...overlaySurface(theme),
  borderRadius: theme.spacing(4),
  minHeight: 44,
  minWidth: 0,
  maxWidth: '100%',
  pointerEvents: 'auto'
});

const sheetItem = {
  display: 'grid',
  gridTemplateColumns: '3ch minmax(0, 1fr) auto',
  columnGap: 1,
  rowGap: 0.25,
  px: 1.5,
  py: 1,
  minHeight: 44,
  whiteSpace: 'normal',
  overflowWrap: 'anywhere'
};

const SheetMenu = ({ titleId, label, children }) => {
  const [anchor, setAnchor] = useState(null);
  const menuId = useId();
  const isOpen = Boolean(anchor);
  const handleClose = () => setAnchor(null);

  return (
    <>
      <Button
        id={titleId}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={event => setAnchor(event.currentTarget)}
        endIcon={<ArrowDropDown />}
        sx={theme => ({
          ...toolbarPill(theme),
          ...overlayInteraction,
          justifySelf: 'start',
          textTransform: 'none',
          px: 1.5
        })}>
        <Typography component="span" variant="body1" noWrap>
          {label}
        </Typography>
      </Button>
      <Menu
        anchorEl={anchor}
        open={isOpen}
        onClose={handleClose}
        onClick={handleClose}
        slotProps={{
          list: {
            disablePadding: true,
            id: menuId,
            'aria-labelledby': titleId
          },
          paper: {
            sx: {
              width: '36rem',
              maxWidth: theme => `calc(100% - ${theme.spacing(4)})`,
              maxHeight: 'min(70dvh, 36rem)'
            }
          }
        }}>
        {children}
      </Menu>
    </>
  );
};

SheetMenu.propTypes = {
  titleId: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired
};

const TopographySheet = ({ file, name, views, viewKey, initialPointId }) => {
  const { formatMessage } = useIntl();
  const [drawing, setDrawing] = useState(null);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const isPdf = isTopographyPdf(file);
  const handleError = useCallback(() => setHasError(true), []);

  useEffect(() => {
    if (isPdf) return undefined;
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth && image.naturalHeight) {
        setDrawing(image);
      } else setHasError(true);
    };
    image.onerror = () => setHasError(true);
    // Browser image mode keeps attached SVGs out of the application's DOM.
    image.src = file.completePath;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [file.completePath, attempt, isPdf]);

  if (hasError) {
    return (
      <Alert
        severity="warning"
        action={
          <Button
            onClick={() => {
              setHasError(false);
              setAttempt(value => value + 1);
            }}>
            {formatMessage({ id: 'location.acquisition.retry' })}
          </Button>
        }>
        {formatMessage({
          id: isPdf ? 'PDF preview unavailable.' : 'genericError'
        })}{' '}
        <AppLink href={file.completePath} target="_blank">
          {isPdf ? formatMessage({ id: 'Open PDF' }) : name}
        </AppLink>
      </Alert>
    );
  }
  const loading = (
    <Box
      sx={{
        flex: 1,
        display: 'grid',
        placeItems: 'center',
        color: 'common.white'
      }}>
      <LoadingIndicator />
    </Box>
  );
  if (isPdf) {
    return (
      <Suspense fallback={loading}>
        <TopographyPdf
          src={file.completePath}
          name={name}
          views={views}
          viewKey={viewKey}
          onError={handleError}
          loading={loading}
        />
      </Suspense>
    );
  }
  if (!drawing) return loading;
  return (
    <Suspense fallback={loading}>
      <TopographyMap
        src={file.completePath}
        alt={name}
        fileId={supportsDrawingPoints(file) ? file.id : undefined}
        initialPointId={initialPointId}
        width={drawing.naturalWidth}
        height={drawing.naturalHeight}
        svgImage={isSvgFile(file.fileName) ? drawing : null}
        views={views}
        viewKey={viewKey}
      />
    </Suspense>
  );
};

TopographySheet.propTypes = {
  initialPointId: PropTypes.number,
  file: FilePropTypes.isRequired,
  name: PropTypes.string.isRequired,
  views: PropTypes.instanceOf(Map).isRequired,
  viewKey: PropTypes.string.isRequired
};

// The menu holds the files from the start of the session. Read the cached
// count for visited sheets without fetching markers for unopened drawings.
const SheetPointCount = ({ file }) => {
  const { formatMessage } = useIntl();
  const { data } = useFilePoints(file.id, { enabled: false });
  const count = data?.points?.length ?? file.pointCount;
  return count != null
    ? ` · ${formatMessage({ id: 'Points' })} (${count})`
    : null;
};
SheetPointCount.propTypes = { file: FilePropTypes.isRequired };

const TopographyViewer = ({
  sheets,
  initialIndex,
  initialPointId,
  notice,
  onClose,
  views
}) => {
  const { formatMessage } = useIntl();
  const titleId = useId();
  const [index, setIndex] = useState(initialIndex);
  const { file, title, documentId } = sheets[index];
  const hasSelector = sheets.length > 1;
  const hasGroups = sheets.some(sheet => sheet.documentId !== documentId);
  const labelFile = (entry, position) =>
    decodeFileName(entry.fileName) ||
    formatMessage({ id: 'topography.fileNumber' }, { number: position + 1 });
  const name = labelFile(file, index);
  const titleText = (
    <Typography component="span" variant="inherit" noWrap>
      {title || name}
    </Typography>
  );
  const key = JSON.stringify([documentId, file.id, file.completePath]);
  const downloadLabel = formatMessage(
    { id: 'topography.downloadFile' },
    { name }
  );

  const sheetOptions =
    hasSelector &&
    sheets.flatMap((sheet, position) => {
      const startsDocument =
        position === 0 || sheets[position - 1].documentId !== sheet.documentId;
      const documentTitle =
        sheet.title ||
        formatMessage({ id: 'Document' }) +
          (sheet.documentId ? ` #${sheet.documentId}` : '');
      const fileName = labelFile(sheet.file, position);
      const isSelected = position === index;
      const showHeading = startsDocument && !sheet.documentId;
      const option = (
        <MenuItem
          key={JSON.stringify([
            sheet.documentId,
            sheet.file.id,
            sheet.file.completePath
          ])}
          role="menuitemradio"
          selected={isSelected}
          onClick={() => setIndex(position)}
          aria-label={hasGroups ? `${documentTitle} · ${fileName}` : fileName}
          sx={{
            ...sheetItem,
            borderTop: showHeading && position > 0 ? 1 : 0,
            borderColor: 'divider'
          }}>
          {showHeading && (
            <Typography
              component="span"
              variant="h5"
              sx={{ gridColumn: '2 / -1' }}>
              {documentTitle}
            </Typography>
          )}
          <Typography
            component="span"
            variant="body2"
            aria-hidden="true"
            sx={{
              textAlign: 'end',
              fontVariantNumeric: 'tabular-nums',
              color: 'primary.main'
            }}>
            {position + 1}
          </Typography>
          <Typography
            component="span"
            variant={hasGroups ? 'body2' : 'body1'}
            color={hasGroups ? 'text.secondary' : 'text.primary'}>
            {fileName}
            {sheet.file.id && supportsDrawingPoints(sheet.file) && (
              <SheetPointCount file={sheet.file} />
            )}
          </Typography>
          {isSelected && <CheckIcon color="primary" fontSize="small" />}
        </MenuItem>
      );

      if (!startsDocument || !sheet.documentId) return option;
      return [
        <MenuItem
          key={`document-${sheet.documentId}`}
          component={AppLink}
          nativeButton={false}
          to={`/ui/documents/${sheet.documentId}`}
          underline="hover"
          sx={{
            ...sheetItem,
            gridTemplateColumns: 'minmax(0, 1fr) auto',
            borderTop: position > 0 ? 1 : 0,
            borderColor: 'divider'
          }}>
          <Typography component="span" variant="h5">
            {documentTitle}
          </Typography>
          <ArrowOutward fontSize="small" />
        </MenuItem>,
        option
      ];
    });

  return (
    <StandardDialog
      fullScreen
      open
      titleComponent="div"
      showCloseButton={false}
      aria-labelledby={titleId}
      title={
        <Box
          data-testid="topography-toolbar"
          sx={{
            display: 'grid',
            alignItems: 'center',
            gap: 1,
            px: 1.5,
            pt: theme => `max(${theme.spacing(1.5)}, env(safe-area-inset-top))`,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr) auto',
              lg: notice ? 'minmax(0, 1fr) auto minmax(0, 1fr)' : undefined
            }
          }}>
          {notice}
          {hasSelector ? (
            <SheetMenu
              titleId={titleId}
              label={`${index + 1}/${sheets.length} · ${title || name}`}>
              {sheetOptions}
            </SheetMenu>
          ) : (
            <Typography
              component="h2"
              variant="h5"
              id={titleId}
              title={title || name}
              sx={theme => ({
                ...toolbarPill(theme),
                display: 'flex',
                alignItems: 'center',
                justifySelf: 'start',
                ...(documentId ? overlayInteraction : { px: 2 })
              })}>
              {documentId ? (
                <AppLink
                  to={`/ui/documents/${documentId}`}
                  underline="hover"
                  color="inherit"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    px: 2,
                    minHeight: 44,
                    minWidth: 0,
                    borderRadius: 'inherit',
                    '&:focus-visible': { outline: '2px solid currentColor' }
                  }}>
                  {titleText}
                  <ArrowOutward fontSize="small" />
                </AppLink>
              ) : (
                titleText
              )}
            </Typography>
          )}
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              justifySelf: 'end',
              pointerEvents: 'auto'
            }}>
            <PreviewActions
              onDownload={() => downloadFile(file.completePath, name)}
              downloadLabel={downloadLabel}
              onClose={onClose}
            />
          </Box>
        </Box>
      }
      onClose={onClose}
      scrollable={false}
      slotProps={{
        paper: {
          'data-topography-viewer': '',
          sx: {
            bgcolor: '#303030',
            position: 'relative',
            '&& .MuiDialogTitle-root': {
              zIndex: 1,
              pointerEvents: 'none',
              m: 0,
              p: 0
            },
            '&& .MuiDialogContent-root': {
              position: 'static',
              display: 'flex',
              flexDirection: 'column',
              p: 0
            }
          }
        }
      }}>
      <TopographySheet
        key={key}
        initialPointId={index === initialIndex ? initialPointId : undefined}
        file={file}
        name={name}
        views={views}
        viewKey={key}
      />
    </StandardDialog>
  );
};

TopographyViewer.propTypes = {
  notice: PropTypes.node,
  initialPointId: PropTypes.number,
  sheets: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string,
      documentId: PropTypes.number,
      file: FilePropTypes.isRequired
    })
  ).isRequired,
  initialIndex: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
  views: PropTypes.instanceOf(Map).isRequired
};

export default TopographyViewer;
