import { useEffect, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  Select,
  IconButton,
  Typography
} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import DownloadIcon from '@mui/icons-material/Download';
import StandardDialog from '@/components/common/StandardDialog';
import AppLink from '@/components/common/AppLink';
import { FilePropTypes } from '@/types/document.type';
import {
  decodeFileName,
  downloadFile
} from '@/components/common/DocumentsList/utils/imageUtils';
import { getDrawingLabel } from '@/utils/topography';
import TopographyMap from './TopographyMap';

const TopographyImage = ({ file, name, views, viewKey }) => {
  const { formatMessage } = useIntl();
  const [dimensions, setDimensions] = useState(null);
  const [hasError, setHasError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      if (image.naturalWidth && image.naturalHeight) {
        setDimensions({
          width: image.naturalWidth,
          height: image.naturalHeight
        });
      } else setHasError(true);
    };
    image.onerror = () => setHasError(true);
    // Browser image mode keeps attached SVGs out of the application's DOM.
    image.src = file.completePath;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [file.completePath, attempt]);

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
        {formatMessage({ id: 'genericError' })}{' '}
        <AppLink href={file.completePath}>{name}</AppLink>
      </Alert>
    );
  }
  if (!dimensions) {
    return (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
        <CircularProgress aria-label={formatMessage({ id: 'Loading ...' })} />
      </Box>
    );
  }
  return (
    <TopographyMap
      src={file.completePath}
      alt={name}
      width={dimensions.width}
      height={dimensions.height}
      views={views}
      viewKey={viewKey}
    />
  );
};

TopographyImage.propTypes = {
  file: FilePropTypes.isRequired,
  name: PropTypes.string.isRequired,
  views: PropTypes.instanceOf(Map).isRequired,
  viewKey: PropTypes.string.isRequired
};

const TopographyViewer = ({ title, files, initialIndex, onClose, views }) => {
  const { formatMessage } = useIntl();
  const titleId = useId();
  const [index, setIndex] = useState(initialIndex);
  const file = files[index];
  const labelFile = (entry, position) =>
    decodeFileName(entry.fileName) ||
    formatMessage({ id: 'topography.fileNumber' }, { number: position + 1 });
  if (!file) return null;
  const name = labelFile(file, index);
  const key = JSON.stringify([file.id, file.completePath]);

  return (
    <StandardDialog
      fullScreen
      open
      titleComponent="div"
      aria-labelledby={titleId}
      title={
        <Stack
          direction="row"
          sx={{ alignItems: 'center', gap: { xs: 0, sm: 1 }, minHeight: 44 }}>
          <Typography
            component="h2"
            variant="h5"
            noWrap
            id={titleId}
            title={title || name}
            sx={{
              flex: 1,
              display: { xs: files.length > 1 ? 'none' : 'block', sm: 'block' }
            }}>
            {title || name}
          </Typography>
          {files.length > 1 && (
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                minWidth: 0,
                maxWidth: { sm: '50%' },
                flex: { xs: 1, sm: '0 1 auto' }
              }}>
              <IconButton
                aria-label={formatMessage({ id: 'Previous image' })}
                disabled={index === 0}
                sx={{ width: 44, height: 44 }}
                onClick={() => setIndex(index - 1)}>
                <ChevronLeft />
              </IconButton>
              <Select
                variant="standard"
                disableUnderline
                value={index}
                inputProps={{ 'aria-label': formatMessage({ id: 'File' }) }}
                sx={{
                  minWidth: 0,
                  flex: 1,
                  '& .MuiSelect-select': { py: 1.25, textAlign: 'center' }
                }}
                renderValue={() =>
                  `${index + 1} / ${files.length} · ${getDrawingLabel(name, title)}`
                }
                onChange={event => setIndex(Number(event.target.value))}>
                {files.map((entry, position) => (
                  <MenuItem
                    sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                    key={JSON.stringify([entry.id, entry.completePath])}
                    value={position}>
                    {labelFile(entry, position)}
                  </MenuItem>
                ))}
              </Select>
              <IconButton
                aria-label={formatMessage({ id: 'Next image' })}
                disabled={index === files.length - 1}
                sx={{ width: 44, height: 44 }}
                onClick={() => setIndex(index + 1)}>
                <ChevronRight />
              </IconButton>
            </Stack>
          )}
          <Button
            variant="text"
            title={name}
            aria-label={formatMessage({ id: 'Download' })}
            sx={{
              minHeight: 44,
              minWidth: 44,
              flexShrink: 0,
              textTransform: 'none',
              gap: 0.75
            }}
            onClick={() => downloadFile(file.completePath, name)}>
            <DownloadIcon fontSize="small" />
            <Box
              component="span"
              sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {formatMessage({ id: 'Download' })}
            </Box>
          </Button>
        </Stack>
      }
      onClose={onClose}
      scrollable={false}
      slotProps={{
        paper: {
          'data-topography-viewer': '',
          sx: {
            '&& .MuiDialogTitle-root': {
              mt: 0,
              py: 0.5,
              pl: { xs: 0.5, sm: 2 },
              pr: 6.5,
              borderBottom: 1,
              borderColor: 'divider'
            },
            '&& .MuiDialogContent-root': {
              display: 'flex',
              flexDirection: 'column',
              p: 0
            }
          }
        }
      }}>
      <TopographyImage
        key={key}
        file={file}
        name={name}
        views={views}
        viewKey={key}
      />
    </StandardDialog>
  );
};

TopographyViewer.propTypes = {
  title: PropTypes.string,
  files: PropTypes.arrayOf(FilePropTypes).isRequired,
  initialIndex: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
  views: PropTypes.instanceOf(Map).isRequired
};

export default TopographyViewer;
