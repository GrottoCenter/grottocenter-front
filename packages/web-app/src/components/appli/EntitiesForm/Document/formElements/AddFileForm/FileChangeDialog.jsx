import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import StandardDialog from '@/components/common/StandardDialog';
import { useFilePoints } from '@/hooks';
import { FilePropTypes } from '@/types/document.type';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import { canSetPanorama } from '@/utils/documentPanorama';
import { supportsDrawingPoints } from '@/utils/topography';
import { POINT_MARKER_COLOR } from '@/components/common/Maps/common/mapMarkerColors';
import { IS_DELETED, IS_MODIFIED } from './FileHelpers';

const FileChangeDialog = ({
  file,
  mode,
  files,
  replacement,
  needsDecision: annotated,
  onClose,
  onApply
}) => {
  const { formatMessage: t } = useIntl();
  const rename = mode === 'rename';
  const remove = mode === 'remove';
  const [strategy, setStrategy] = useState('');
  const [url, setUrl] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState(file.fileName.replace(/\.[^.]+$/, ''));
  const suffix = file.fileName.match(/\.[^.]+$/)?.[0] ?? '';
  const fileName = name.trim() + suffix;
  const duplicate = files.some(
    item =>
      item !== file && item.state !== IS_DELETED && item.fileName === fileName
  );
  const preview =
    annotated && replacement && supportsDrawingPoints(replacement);
  const points = useFilePoints(preview ? file.id : null);
  useEffect(() => {
    if (!preview) return undefined;
    const source = URL.createObjectURL(replacement.file);
    setUrl(source);
    return () => URL.revokeObjectURL(source);
  }, [replacement, preview]);
  const ready = loaded && points.isSuccess && !failed;
  let valid = true;
  if (rename)
    valid =
      Boolean(name.trim()) &&
      !/[\\/]/.test(name) &&
      !duplicate &&
      fileName !== file.fileName;
  else if (!remove && annotated)
    valid = strategy === 'remove' || (strategy === 'preserve' && ready);
  const apply = () => {
    if (!valid) return;
    if (rename)
      onApply(
        files.map(item =>
          item === file ? { ...file, fileName, state: IS_MODIFIED } : item
        )
      );
    else {
      const next = files.map(item =>
        item === file
          ? {
              ...file,
              state: IS_DELETED,
              ...(remove && annotated ? { positionStrategy: 'remove' } : {})
            }
          : item
      );
      if (replacement)
        next.push({
          ...replacement,
          replacesFileId: file.id,
          ...(annotated ? { positionStrategy: strategy } : {}),
          ...(strategy === 'preserve' && canSetPanorama(replacement.fileName)
            ? { isPanorama: false }
            : {})
        });
      onApply(next);
    }
    onClose();
  };
  let title = t({ id: 'drawing.replace' });
  if (rename) title = t({ id: 'drawing.rename' });
  if (remove) title = t({ id: 'Delete' });
  return (
    <StandardDialog
      open
      maxWidth={preview ? 'md' : 'xs'}
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button variant="outlined" onClick={onClose}>
            {t({ id: 'Cancel' })}
          </Button>
          <Button
            data-testid="confirm-file-change"
            color={remove || strategy === 'remove' ? 'error' : 'primary'}
            variant="contained"
            disabled={!valid}
            onClick={apply}>
            {title}
          </Button>
        </>
      }>
      <Stack spacing={1.5} sx={{ overflowWrap: 'anywhere' }}>
        <Typography>
          {file.fileName}
          {replacement && ` → ${replacement.fileName}`}
        </Typography>
        {rename && (
          <TextField
            autoFocus
            label={t({ id: 'Name' })}
            value={name}
            onChange={event => setName(event.target.value)}
            slotProps={{
              htmlInput: {
                maxLength: TEXT_LENGTH_LIMITS.FILE_NAME - suffix.length
              },
              input: { endAdornment: suffix }
            }}
            error={duplicate}
            helperText={
              duplicate
                ? t({ id: 'documentForm.duplicateFile' }, { file: fileName })
                : null
            }
          />
        )}
        {!rename && annotated && (
          <>
            <Alert severity="warning">
              {t(
                { id: 'drawing.positionsHint' },
                { count: file.pointCount ?? 0 }
              )}
            </Alert>
            {replacement && (
              <Typography>{t({ id: 'drawing.framingWarning' })}</Typography>
            )}
            {preview && url && (
              <Box
                sx={{
                  position: 'relative',
                  alignSelf: 'center',
                  maxWidth: '100%',
                  lineHeight: 0
                }}>
                <Box
                  component="img"
                  src={url}
                  alt={replacement.fileName}
                  onLoad={() => setLoaded(true)}
                  onError={() => setFailed(true)}
                  sx={{ maxWidth: '100%', maxHeight: '46vh' }}
                />
                {ready &&
                  points.data.points.map(p => (
                    <Box
                      key={p.pointId}
                      title={p.label}
                      sx={{
                        position: 'absolute',
                        top: `${p.v * 100}%`,
                        left: `${p.u * 100}%`,
                        transform: 'translate(-50%,-50%)',
                        width: 10,
                        height: 10,
                        bgcolor: POINT_MARKER_COLOR,
                        border: '1px solid white',
                        boxShadow: 1,
                        borderRadius: '50%'
                      }}
                    />
                  ))}
              </Box>
            )}
            {(failed || points.isError) && (
              <Alert severity="error">{t({ id: 'genericError' })}</Alert>
            )}
            {replacement && (
              <RadioGroup
                value={strategy}
                onChange={event => setStrategy(event.target.value)}>
                {preview && (
                  <FormControlLabel
                    control={<Radio />}
                    disabled={!ready}
                    value="preserve"
                    label={t({ id: 'drawing.preserve' })}
                  />
                )}
                <FormControlLabel
                  control={<Radio />}
                  value="remove"
                  label={t({ id: 'drawing.discard' })}
                />
              </RadioGroup>
            )}
          </>
        )}
      </Stack>
    </StandardDialog>
  );
};
FileChangeDialog.propTypes = {
  file: FilePropTypes.isRequired,
  files: PropTypes.arrayOf(FilePropTypes).isRequired,
  replacement: PropTypes.shape({
    file: PropTypes.instanceOf(File).isRequired,
    fileName: PropTypes.string.isRequired
  }),
  needsDecision: PropTypes.bool.isRequired,
  mode: PropTypes.oneOf(['rename', 'remove', 'replace']).isRequired,
  onApply: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};
export default FileChangeDialog;
