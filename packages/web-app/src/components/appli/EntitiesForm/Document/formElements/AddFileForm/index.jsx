import { Alert, Button, Tooltip, Typography } from '@mui/material';
import DriveFileRenameOutline from '@mui/icons-material/DriveFileRenameOutline';
import FindReplace from '@mui/icons-material/FindReplace';
import { useState, useRef } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { MAX_SIZE_OF_UPLOADED_FILES } from '@/conf/config';
import { canSetPanorama } from '@/utils/documentPanorama';
import { DocumentFileErrorPropTypes } from '@/types/document.type';
import { useFileFormats } from '@/hooks';
import { supportsDrawingPoints } from '@/utils/topography';
import FileChangeDialog from './FileChangeDialog';
import ErrorsList from './ErrorsList';
import {
  getFileSizeError,
  IS_DELETED,
  isRetainedFile,
  IS_NEW,
  IS_MODIFIED,
  validateAndBuildFileEntries
} from './FileHelpers';
import FileSelectorInput, {
  REJECTION_REASONS
} from '../../../../../common/FileSelectorInput';
import PdfPageOffsetEditor from '../PdfPageOffsetEditor';
import DocumentPdfAnalysis from '../DocumentPdfAnalysis';
import PanoramaDisplayEditor from '../PanoramaDisplayEditor';

const FILE_ACTION_SX = {
  minWidth: { xs: 44, sm: 32 },
  height: { xs: 44, sm: 32 },
  p: 0.5
};

const ReplaceFileButton = ({ label, fileName, disabled, accept, onChange }) => {
  const inputRef = useRef(null);
  return (
    <>
      <Tooltip title={label}>
        <Button
          type="button"
          variant="text"
          disabled={disabled}
          sx={FILE_ACTION_SX}
          aria-label={`${label} ${fileName}`}
          onClick={() => inputRef.current?.click()}>
          <FindReplace fontSize="small" />
        </Button>
      </Tooltip>
      <input
        ref={inputRef}
        hidden
        disabled={disabled}
        type="file"
        accept={accept}
        data-testid="replace-selected-file"
        onChange={onChange}
      />
    </>
  );
};

ReplaceFileButton.propTypes = {
  label: PropTypes.string.isRequired,
  fileName: PropTypes.string.isRequired,
  disabled: PropTypes.bool.isRequired,
  accept: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired
};

const AddFileForm = ({
  files,
  setFiles,
  acceptConfig = null,
  allowFileAdd = true,
  allowAiAnalysis = false,
  showUploader = true,
  disabled = false,
  isDrawing = false,
  reviewFileId,
  fileError
}) => {
  const { formatMessage } = useIntl();
  const [change, setChange] = useState(null);
  const [errors, setErrors] = useState([]);
  const {
    mimeTypes,
    extensions: backendExtensions,
    isLoading
  } = useFileFormats();
  const extensions =
    acceptConfig?.extensions ??
    backendExtensions.filter(e => e !== null).map(e => e.trim());
  // Build the accept attribute from both MIME types and file extensions. Some
  // supported formats have MIME types the browser cannot resolve to a picker
  // filter (e.g. application/gpx+xml, or the application/octet-stream Therion
  // formats th/th2/thconfig/lox/xvi…), so listing the extensions explicitly is
  // what actually makes those files selectable.
  const dottedExtensions = extensions.map(e => `.${e}`);
  const accept = [
    acceptConfig?.mime ?? mimeTypes.toString(),
    ...dottedExtensions
  ]
    .filter(Boolean)
    .join(',');
  const conflictId =
    fileError?.code === 'POSITION_STRATEGY_REQUIRED'
      ? fileError.file?.id
      : reviewFileId;
  const original = conflictId && files.find(file => file.id === conflictId);
  const proposed =
    original && files.find(file => file.replacesFileId === original.id);
  // A supported drawing can gain positions after this form loads, even
  // when its displayed count is zero. Ask for a strategy before submission.
  const needsDecision = file =>
    file.pointCount > 0 ||
    (file.id && file.id === conflictId) ||
    (isDrawing && supportsDrawingPoints(file));
  const visibleFiles = files.filter(isRetainedFile);
  const canAddFiles = allowFileAdd && showUploader;

  // react-dropzone dispatches accepted and rejected files through two separate
  // callbacks within a single onDrop event. React 18 batches the two setErrors
  // calls, so a naive setErrors(newValue) in each would let the later call
  // silently drop the earlier one — losing domain errors (duplicate names,
  // missing extensions) whenever a mixed drop also has rejections. The ref
  // below records that updateFiles ran in the current event so handleRejections
  // knows whether to reset (rejections-only drop) or append (mixed drop). A
  // microtask clears it after the synchronous batch completes.
  const acceptedInThisDropRef = useRef(false);

  const updateFiles = newFiles => {
    acceptedInThisDropRef.current = true;
    queueMicrotask(() => {
      acceptedInThisDropRef.current = false;
    });
    const { entries, errors: errorsList } = validateAndBuildFileEntries(
      newFiles,
      files,
      formatMessage,
      acceptConfig?.extensions
    );
    setErrors(errorsList);
    setFiles([...files, ...entries]);
  };

  const handleRejections = rejections => {
    const messages = rejections.map(({ fileName, reasons }) => {
      if (reasons.includes(REJECTION_REASONS.TOO_LARGE)) {
        return getFileSizeError(fileName, formatMessage);
      }
      if (reasons.includes(REJECTION_REASONS.TYPE_NOT_ACCEPTED)) {
        return formatMessage(
          {
            id: 'error on file type',
            defaultMessage: 'The file type is not accepted: {file}.'
          },
          { file: fileName }
        );
      }
      return formatMessage(
        {
          id: 'This file was rejected: {file}.',
          defaultMessage: 'This file was rejected: {file}.'
        },
        { file: fileName }
      );
    });
    // Capture before React evaluates the updater, possibly after the microtask.
    const shouldAppend = acceptedInThisDropRef.current;
    setErrors(prev => (shouldAppend ? [...prev, ...messages] : messages));
  };

  const removeFile = (_fileName, target) => {
    if (target.state === IS_NEW) {
      // Removing an unsubmitted replacement cancels the replacement.
      setFiles(
        files
          .filter(file => file !== target)
          .map(file =>
            target.replacesFileId && file.id === target.replacesFileId
              ? { ...file, state: target.previousState }
              : file
          )
      );
    } else if (needsDecision(target)) {
      setChange({ mode: 'remove', file: target });
    } else {
      setFiles(
        files.map(file =>
          file === target ? { ...file, state: IS_DELETED } : file
        )
      );
    }
  };

  const renderFileDetails = (file, url) => {
    const hasPositions =
      file.pointCount > 0 || file.positionStrategy === 'preserve';
    const count = (hasPositions ||
      (isDrawing && file.pointCount === 0 && supportsDrawingPoints(file))) && (
      <Typography variant="caption" sx={{ px: 1.5, pb: 1, display: 'block' }}>
        {file.pointCount != null
          ? `${formatMessage({ id: 'Points' })} (${file.pointCount})`
          : formatMessage({ id: 'drawing.preserve' })}
      </Typography>
    );
    if (hasPositions) return count;
    if (canSetPanorama(file.fileName)) {
      return (
        <>
          {count}
          <PanoramaDisplayEditor
            isNew={file.state === IS_NEW}
            value={
              file.state === IS_NEW
                ? file.isPanorama
                : (file.isPanorama ?? false)
            }
            error={fileError?.file === file ? fileError.code : undefined}
            onChange={isPanorama =>
              setFiles(
                files.map(item =>
                  item === file
                    ? {
                        ...item,
                        isPanorama,
                        state: item.state === IS_NEW ? IS_NEW : IS_MODIFIED
                      }
                    : item
                )
              )
            }
          />
        </>
      );
    }
    if (!/\.pdf$/i.test(file.fileName)) return count || null;
    return (
      <PdfPageOffsetEditor
        src={url}
        value={file.pdfPageOffset}
        onChange={offset =>
          setFiles(
            files.map(item =>
              item === file
                ? {
                    ...item,
                    pdfPageOffset: offset,
                    state: item.state === IS_NEW ? IS_NEW : IS_MODIFIED
                  }
                : item
            )
          )
        }
      />
    );
  };

  const renderFileActions = file => {
    const analyze =
      allowAiAnalysis &&
      (file.file instanceof File || file.completePath) &&
      /\.pdf$/i.test(file.fileName);
    const editable = file.id && canAddFiles && file.isValidated !== false;
    if (!analyze && !editable) return null;
    const rename = formatMessage({ id: 'drawing.rename' });
    const replace = formatMessage({ id: 'drawing.replace' });
    return (
      <>
        {analyze && (
          <DocumentPdfAnalysis
            file={file.file instanceof File ? file.file : file}
            disabled={disabled}
          />
        )}
        {editable && (
          <>
            <Tooltip title={rename}>
              <Button
                type="button"
                variant="text"
                disabled={disabled}
                sx={FILE_ACTION_SX}
                aria-label={`${rename} ${file.fileName}`}
                data-testid="rename-selected-file"
                onClick={() => setChange({ mode: 'rename', file })}>
                <DriveFileRenameOutline fontSize="small" />
              </Button>
            </Tooltip>
            <ReplaceFileButton
              label={replace}
              fileName={file.fileName}
              disabled={disabled}
              accept={accept}
              onChange={event => {
                const input = event.currentTarget;
                const upload = input.files?.[0];
                input.value = '';
                if (!upload) return;
                const result = validateAndBuildFileEntries(
                  [upload],
                  files.filter(item => item !== file),
                  formatMessage,
                  extensions
                );
                setErrors(result.errors);
                if (result.entries.length)
                  setChange({
                    mode: 'replace',
                    file,
                    replacement: {
                      ...result.entries[0],
                      previousState: file.state
                    }
                  });
              }}
            />
          </>
        )}
      </>
    );
  };

  return (
    <>
      {Boolean(original) &&
        !original.positionStrategy &&
        !proposed?.positionStrategy && (
          <Alert
            severity="warning"
            action={
              original.state === IS_DELETED && (
                <Button
                  onClick={() =>
                    setChange({
                      mode: proposed ? 'replace' : 'remove',
                      file: original,
                      replacement: proposed
                    })
                  }>
                  {formatMessage({ id: 'Edit' })}
                </Button>
              )
            }>
            {formatMessage({ id: 'POSITION_STRATEGY_REQUIRED' })}{' '}
            {original.fileName} #{original.id}
          </Alert>
        )}
      <FileSelectorInput
        files={visibleFiles}
        onFilesAdd={updateFiles}
        onFileRemove={removeFile}
        onFileRejections={handleRejections}
        accept={accept}
        extensions={extensions}
        maxSize={MAX_SIZE_OF_UPLOADED_FILES}
        allowFileAdd={canAddFiles}
        disabled={(canAddFiles && isLoading) || disabled}
        renderFileDetails={allowFileAdd ? renderFileDetails : undefined}
        renderFileActions={renderFileActions}
      />
      <ErrorsList errors={errors} />
      {change && (
        <FileChangeDialog
          mode={change.mode}
          file={change.file}
          replacement={change.replacement}
          needsDecision={Boolean(needsDecision(change.file))}
          files={
            change.replacement
              ? files.filter(item => item !== change.replacement)
              : files
          }
          onClose={() => setChange(null)}
          onApply={setFiles}
        />
      )}
    </>
  );
};

AddFileForm.propTypes = {
  allowAiAnalysis: PropTypes.bool,
  allowFileAdd: PropTypes.bool,
  showUploader: PropTypes.bool,
  disabled: PropTypes.bool,
  isDrawing: PropTypes.bool,
  reviewFileId: PropTypes.number,
  fileError: DocumentFileErrorPropTypes,
  acceptConfig: PropTypes.shape({
    extensions: PropTypes.arrayOf(PropTypes.string).isRequired,
    mime: PropTypes.string.isRequired
  }),
  files: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  setFiles: PropTypes.func.isRequired
};

export default AddFileForm;
