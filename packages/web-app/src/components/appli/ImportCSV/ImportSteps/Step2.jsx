import { useContext, useEffect, useRef, useState } from 'react';
import Papa from 'papaparse';
import { useIntl } from 'react-intl';
import { Box, Typography } from '@mui/material';
import Alert from '../../../common/Alert';
import FileSelectorInput, {
  REJECTION_REASONS
} from '../../../common/FileSelectorInput';
import { ImportPageContentContext } from '../Provider';
import checkData, { getRequiredColumns } from '../checkData';
import formatBytes from '../../../../utils/formatBytes';

const ACCEPT = { 'text/csv': ['.csv'] };
const EXTENSIONS = ['.csv'];
const countLineBreaks = value => value.match(/\r\n|\n|\r/g)?.length ?? 0;

const delimiters = [',', '\t', '|', ';', Papa.RECORD_SEP, Papa.UNIT_SEP];

const getCsvDelimiter = (text, selectedType) => {
  const [firstLine] = text.trimStart().split(/\r\n|\n|\r/, 1);
  const requiredColumns = getRequiredColumns(selectedType);
  // A complete header identifies the delimiter even when a data row is malformed.
  const matches = delimiters.filter(delimiter => {
    if (!firstLine.includes(delimiter)) return false;
    const {
      data: [header],
      errors
    } = Papa.parse(firstLine, { delimiter });
    return (
      errors.length === 0 &&
      requiredColumns.every(column =>
        header?.some(field => field.trim() === column)
      )
    );
  });
  return matches.length === 1 ? matches[0] : undefined;
};

const parseCsv = (text, selectedType, formatMessage) => {
  const rows = [];
  const sourceLines = [];
  const rowErrors = [];
  let cursor = 0;
  let line = 1;
  Papa.parse(text, {
    delimiter: getCsvDelimiter(text, selectedType),
    transformHeader: header => header.trim(),
    header: true,
    skipEmptyLines: true,
    step: ({ data, errors, meta }) => {
      line += countLineBreaks(text.slice(cursor, meta.cursor));
      cursor = meta.cursor;
      const embeddedBreaks = Object.values(data)
        .flat()
        .reduce((count, value) => count + countLineBreaks(value), 0);
      const sourceLine =
        line - embeddedBreaks - Number(text.endsWith(meta.linebreak, cursor));
      rows.push(data);
      sourceLines.push(sourceLine);
      errors.forEach(error =>
        rowErrors.push({
          errorMessage: `Import error ${error.message}`,
          row: sourceLine
        })
      );
    }
  });
  checkData(rows, selectedType, formatMessage).forEach(error =>
    rowErrors.push({ ...error, row: sourceLines[error.row - 2] })
  );
  return rowErrors.length
    ? { rows: [], sourceLines: [], rowErrors }
    : { rows, sourceLines, rowErrors };
};

const Step2 = () => {
  const { fileSelection, selectedType, updateFileSelection } = useContext(
    ImportPageContentContext
  );
  const { formatMessage } = useIntl();
  const [rejectionError, setRejectionError] = useState(null);
  const parseGenerationRef = useRef(0);
  const { file: selectedFile, rowErrors = [] } = fileSelection ?? {};

  // A file read kicked off on this step cannot update a later import session.
  useEffect(
    () => () => {
      parseGenerationRef.current += 1;
    },
    []
  );

  const clearImportedFile = () => {
    parseGenerationRef.current += 1;
    setRejectionError(null);
    updateFileSelection(null);
  };

  const parseFile = async file => {
    clearImportedFile();
    const parseGeneration = parseGenerationRef.current;
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      if (parseGeneration !== parseGenerationRef.current) return;
      const parsed = parseCsv(text, selectedType, formatMessage);
      updateFileSelection({ file, ...parsed });
      if (!parsed.rows.length && !parsed.rowErrors.length)
        setRejectionError(formatMessage({ id: 'No result.' }));
    } catch {
      if (parseGeneration === parseGenerationRef.current)
        setRejectionError(formatMessage({ id: 'This file was rejected.' }));
    }
  };

  const handleFileRejections = rejections => {
    const [rejection] = rejections;
    if (!rejection) return;
    clearImportedFile();
    const messageId = rejection.reasons.includes(
      REJECTION_REASONS.TYPE_NOT_ACCEPTED
    )
      ? 'Only CSV files are accepted.'
      : 'This file was rejected.';
    setRejectionError(
      formatMessage({ id: messageId, defaultMessage: messageId })
    );
  };

  const files = selectedFile
    ? [{ fileName: selectedFile.name, file: selectedFile }]
    : [];

  return (
    <>
      <FileSelectorInput
        files={files}
        multiple={false}
        maxFiles={1}
        accept={ACCEPT}
        extensions={EXTENSIONS}
        onFilesAdd={([file]) => file && parseFile(file)}
        onFileRemove={clearImportedFile}
        onFileRejections={handleFileRejections}
      />
      {selectedFile && (
        <Box sx={{ mt: 1 }}>
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary'
            }}>
            {formatBytes(selectedFile.size)}
          </Typography>
        </Box>
      )}
      {rejectionError && <Alert content={rejectionError} severity="error" />}
      {rowErrors.map(err => (
        <Alert
          content={`${formatMessage({ id: 'Row' })} ${err.row} : ${err.errorMessage}`}
          key={err.row + err.errorMessage}
          severity="error"
        />
      ))}
    </>
  );
};

export default Step2;
