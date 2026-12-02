import { useContext, useEffect, useRef } from 'react';
import { Box, Typography } from '@mui/material';
import PublishIcon from '@mui/icons-material/Publish';
import { useIntl } from 'react-intl';
import { ImportPageContentContext } from '../Provider';
import ActionButton from '../../../common/ActionButton';
import { DOCUMENT, STEP_IMPORT } from '../constants';
import Alert from '../../../common/Alert';

// Step 4 — Confirmation: shows the dry-run review (what will / won't be
// imported) and triggers the import. The actual execution, progress and result
// live on step 5 (Import); this step advances there as soon as the submission
// is accepted, so a rejected submission (e.g. a 403) stays here and can be
// retried.
const Step4 = () => {
  const { formatMessage } = useIntl();
  const { fileSelection, selectedType, updateCurrentStep, importSession } =
    useContext(ImportPageContentContext);
  const { rows: importData, sourceLines } = fileSelection;

  const {
    resultCheck,
    checkRows,
    importRows,
    isChecking,
    isImporting,
    batchId,
    isPolling,
    resultImport,
    error,
    isLoading
  } = importSession;

  const {
    willBeCreated: willBeCreatedData,
    willBeCreatedAsDuplicates: willBeCreatedAsDuplicatesData,
    wontBeCreated: wontBeCreateData
  } = resultCheck;

  const handleOnClick = () => {
    if (selectedType === DOCUMENT) {
      // The dry run identifies excluded rows by their position in importData.
      // Keep the remaining rows in file order and remember their source lines.
      const excludedLines = new Set(wontBeCreateData?.map(row => row.line));
      const rows = [];
      const importedSourceLines = [];
      importData.forEach((row, index) => {
        const line = index + 2;
        if (!excludedLines.has(line)) {
          rows.push(row);
          importedSourceLines.push(sourceLines[index] ?? line);
        }
      });
      importRows(selectedType, rows, importedSourceLines);
      return;
    }

    const rows = [
      ...(willBeCreatedData ?? []),
      ...(willBeCreatedAsDuplicatesData ?? [])
    ];
    importRows(selectedType, rows);
  };

  // Move to the Import step only once the submission is accepted: an async
  // entrance import sets batchId/isPolling, a synchronous documents import sets
  // resultImport. A failed submission (403, 500) sets none of these, so we stay
  // here with the error shown and the button available for a retry.
  useEffect(() => {
    if (batchId || resultImport || isPolling) {
      updateCurrentStep(STEP_IMPORT);
    }
  }, [batchId, resultImport, isPolling, updateCurrentStep]);

  // Only trigger the check-rows dry-run when landing on this step fresh. If an
  // import is already ongoing or completed (batchId/resultImport set), the
  // effect above forwards to step 5 instead of re-running a check-rows POST for
  // thousands of rows. Captured once so the guard does not flip mid-render.
  const hasStartedCheck = useRef(Boolean(batchId || resultImport));

  useEffect(() => {
    if (hasStartedCheck.current) return;
    hasStartedCheck.current = true;
    checkRows(selectedType, importData);
  }, [selectedType, importData, checkRows]);

  const somethingWillBeCreated =
    (willBeCreatedData && willBeCreatedData.length > 0) ||
    (willBeCreatedAsDuplicatesData && willBeCreatedAsDuplicatesData.length > 0);

  return (
    <>
      <Typography>
        {formatMessage({
          id: 'The functionality to check for duplicates has not been fully implemented.'
        })}
        &nbsp;
        {formatMessage({
          id: 'Please be careful not to import any documents or entrances which are already present in Grottocenter.'
        })}
      </Typography>

      {/* Loading feedback while the initial dry-run or the submission is in
          flight — both stall the button, so a generic message fits both. Once
          the submission is accepted the effect advances to the Import step. */}
      {isLoading && (
        <Typography>
          {formatMessage({ id: 'Processing, this may take some time...' })}
        </Typography>
      )}

      {wontBeCreateData && wontBeCreateData.length > 0 && (
        <Alert
          severity="error"
          title={formatMessage(
            {
              id: 'csvImport.willNotBeImported',
              defaultMessage: "{number} rows won't be imported."
            },
            {
              number: wontBeCreateData.length
            }
          )}
          content={
            <Box
              component="ul"
              sx={{ my: 0.5, ps: 2.5, overflowWrap: 'anywhere' }}>
              {wontBeCreateData.map(row => (
                <li key={row.line}>
                  {formatMessage({ id: 'Row' })}{' '}
                  {sourceLines[row.line - 2] ?? row.line}
                  {row.message && ` — ${row.message}`}
                </li>
              ))}
            </Box>
          }
        />
      )}

      {willBeCreatedData && willBeCreatedData.length > 0 && (
        <Alert
          severity="info"
          title={formatMessage(
            {
              id: 'csvImport.willBeImported',
              defaultMessage: '{number} entities will be imported.'
            },
            {
              number: willBeCreatedData.length
            }
          )}
        />
      )}

      {willBeCreatedAsDuplicatesData &&
        willBeCreatedAsDuplicatesData.length > 0 && (
          <Alert
            severity="warning"
            title={formatMessage(
              {
                id: 'csvImport.willBeImportedAsDuplicates',
                defaultMessage:
                  '{number} entities will be imported as duplicates.'
              },
              {
                number: willBeCreatedAsDuplicatesData.length
              }
            )}
          />
        )}

      {/* Submit / check rejection (e.g. the 403 "not authorized" body).
          Grottocenter uses the English string itself as the translation key,
          so formatMessage localizes known messages and falls back to the raw
          text. Shown here — right above the Import button — because a
          rejected submission keeps the user on this step to retry. */}
      {error && (
        <Alert
          data-testid="csv-import-error-alert"
          severity="error"
          title={formatMessage({
            id: error,
            defaultMessage: error
          })}
        />
      )}

      {somethingWillBeCreated && (
        <Box sx={{ textAlign: 'center' }}>
          <ActionButton
            data-testid="csv-import-submit-button"
            label={formatMessage({ id: 'Import' })}
            onClick={handleOnClick}
            loading={isChecking || isImporting}
            icon={<PublishIcon />}
          />
        </Box>
      )}
    </>
  );
};

Step4.propTypes = {};

export default Step4;
