import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useIntl } from 'react-intl';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
  Typography
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import DownloadIcon from '@mui/icons-material/Download';

import { EntityNameWithId } from '@/components/common/EntityId';
import { submitObservationsImport } from '../../../../actions/Observations/importWizard';
import { exportProfile, deriveProfileFileName } from '../utils/profileManager';

// ===== SubmitStep component =====

const SubmitStep = () => {
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Redux state
  const file = useSelector(state => state.importWizard.file);
  const context = useSelector(state => state.importWizard.context);
  const sensorConfigs = useSelector(state => state.importWizard.sensorConfigs);
  const validationResult = useSelector(
    state => state.importWizard.validationResult
  );
  const submission = useSelector(state => state.importWizard.submission);
  const importWizardState = useSelector(state => state.importWizard);

  const creating = context.locationMode === 'newPoint';
  const existing = context.locationMode === 'existingPoint';
  const point = creating ? context.newPoint : context.selectedPoint;
  const target =
    creating || existing ? point?.association : context.association;
  const targetLabel =
    { entrance: 'Entrance', network: 'Network' }[target?.type] ??
    'Entrance or network';
  const created = creating && submission.status === 'SUCCEEDED';

  // Track whether a submission was initiated during this mount
  const submittedRef = useRef(false);

  // Redirect on success — only if the submission happened during this mount
  useEffect(() => {
    if (
      !creating &&
      submittedRef.current &&
      submission.status === 'SUCCEEDED' &&
      submission.documentId
    ) {
      navigate(`/ui/documents/${submission.documentId}`, { replace: true });
    }
  }, [creating, submission.status, submission.documentId, navigate]);

  // ===== Handlers =====

  const handleSubmit = () => {
    submittedRef.current = true;
    const profileJson = exportProfile(importWizardState);
    dispatch(submitObservationsImport(file, profileJson));
  };

  const handleExportProfile = () => {
    const profileJson = exportProfile(importWizardState);
    if (created) {
      delete profileJson.newPoint;
      profileJson.pointId = submission.pointId;
    }
    const fileName = deriveProfileFileName(point?.label || '');
    const blob = new Blob([JSON.stringify(profileJson, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  // ===== Derived values =====

  const isLoading = submission.status === 'LOADING';
  const isFailed = submission.status === 'FAILED';

  const fileName = file
    ? file.name
    : formatMessage({
        id: 'ImportObservationsWizard.SubmitStep.noFile'
      });

  const validRowCount =
    validationResult && validationResult.validRows !== undefined
      ? validationResult.validRows
      : null;

  const errorDetails =
    isFailed && submission.error?.details?.length > 0
      ? submission.error.details
      : [];

  // ===== Render =====

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      data-testid="submit-step">
      {/* Summary section */}
      <Box>
        <Typography variant="h3" component="h2" gutterBottom>
          {formatMessage({
            id: 'ImportObservationsWizard.SubmitStep.summaryTitle'
          })}
        </Typography>

        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
            pl: 0.5
          }}>
          {/* File name */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                minWidth: 160
              }}>
              {formatMessage({
                id: 'ImportObservationsWizard.SubmitStep.summary.fileName'
              })}
            </Typography>
            <Typography variant="body2" data-testid="summary-file-name">
              {fileName}
            </Typography>
          </Box>

          {/* Explicit entrance or network */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                minWidth: 160
              }}>
              {formatMessage({
                id: targetLabel
              })}
            </Typography>
            <Typography variant="body2" data-testid="summary-cave-id">
              {target ? (
                <EntityNameWithId name={target.name} id={target.id} />
              ) : (
                formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.notSet'
                })
              )}
            </Typography>
          </Box>

          {/* Point label */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                minWidth: 160
              }}>
              {formatMessage({
                id: 'ImportObservationsWizard.SubmitStep.summary.pointLabel'
              })}
            </Typography>
            <Typography
              variant="body2"
              sx={{ overflowWrap: 'anywhere' }}
              data-testid="summary-point-label">
              {(creating || existing) && point?.label ? (
                <EntityNameWithId
                  name={point.label}
                  id={existing ? context.pointId : submission.pointId}
                />
              ) : (
                formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.notSet'
                })
              )}
            </Typography>
          </Box>

          {creating && (
            <Typography variant="body2">
              {formatMessage({
                id: point.underground ? 'points.underground' : 'points.surface'
              })}
              {(!point.underground || point.includeUndergroundCoordinates) &&
                ` · ${point.latitude}, ${point.longitude}`}
            </Typography>
          )}
          {/* Sensor configs count */}
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                minWidth: 160
              }}>
              {formatMessage({
                id: 'ImportObservationsWizard.SubmitStep.summary.sensorConfigs'
              })}
            </Typography>
            <Typography variant="body2" data-testid="summary-sensor-configs">
              {sensorConfigs.length}
            </Typography>
          </Box>

          {/* Valid row count */}
          {validRowCount !== null && (
            <Box sx={{ display: 'flex', gap: 0.5 }}>
              <Typography
                variant="body2"
                sx={{
                  color: 'text.secondary',
                  minWidth: 160
                }}>
                {formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.summary.validRows'
                })}
              </Typography>
              <Typography variant="body2" data-testid="summary-valid-rows">
                {validRowCount}
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
      <Divider />
      {/* Error display — inline message and details */}
      {isFailed && submission.error && (
        <Alert severity="error" data-testid="submit-error-details">
          {(() => {
            const translatedMessage = submission.error.code
              ? formatMessage({
                  id: submission.error.code,
                  defaultMessage: submission.error.message
                })
              : null;
            const rawMessage = submission.error.message;
            const showRaw = rawMessage && rawMessage !== translatedMessage;

            return (
              <>
                {translatedMessage && (
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 'bold',
                      mb: showRaw || errorDetails.length > 0 ? 0.5 : 0.25
                    }}>
                    {translatedMessage}
                  </Typography>
                )}
                {showRaw && (
                  <Typography
                    variant="body2"
                    sx={{ mb: errorDetails.length > 0 ? 0.5 : 0.25 }}>
                    {rawMessage}
                  </Typography>
                )}
              </>
            );
          })()}
          {errorDetails.length > 0 && (
            <List dense disablePadding>
              {/* Error details have no stable unique ID — field may repeat */}
              {}
              {errorDetails.map((detail, index) => (
                <ListItem
                  key={detail.field ? `${detail.field}-${index}` : index}
                  disableGutters
                  sx={{ py: 0.25 }}>
                  <ListItemText
                    primary={
                      detail.field
                        ? `${detail.field}: ${detail.message || detail.value}`
                        : detail.message || detail.value
                    }
                    slotProps={{
                      primary: { variant: 'body2' }
                    }}
                  />
                </ListItem>
              ))}
            </List>
          )}
          {!submission.error.message &&
            !submission.error.code &&
            errorDetails.length === 0 && (
              <Typography variant="body2">
                {formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.unknownError'
                })}
              </Typography>
            )}
          {submission.error.referenceId && (
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                mt: 0.5,
                display: 'block'
              }}>
              {formatMessage(
                { id: 'ImportObservationsWizard.SubmitStep.referenceId' },
                { id: submission.error.referenceId }
              )}
            </Typography>
          )}
        </Alert>
      )}
      {creating && (
        <Alert severity={created ? 'success' : 'warning'}>
          {formatMessage({
            id: created
              ? 'ImportObservationsWizard.SubmitStep.created'
              : 'ImportObservationsWizard.SubmitStep.createWarning'
          })}
        </Alert>
      )}
      {/* Action buttons */}
      <Box
        sx={{
          display: 'flex',
          gap: 1,
          flexWrap: 'wrap',
          alignItems: 'center'
        }}>
        {created ? (
          <Button
            variant="contained"
            data-testid="open-document"
            onClick={() =>
              navigate(`/ui/documents/${submission.documentId}`, {
                replace: true
              })
            }>
            {formatMessage({
              id: 'ImportObservationsWizard.SubmitStep.openDocument'
            })}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="primary"
            disabled={isLoading}
            onClick={handleSubmit}
            startIcon={
              isLoading ? (
                <CircularProgress
                  size={18}
                  color="inherit"
                  data-testid="submit-spinner"
                />
              ) : (
                <SendIcon />
              )
            }
            data-testid="submit-button">
            {isLoading
              ? formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.submitting'
                })
              : formatMessage({
                  id: 'ImportObservationsWizard.SubmitStep.submit'
                })}
          </Button>
        )}
        {(!creating || (created && submission.pointId != null)) && (
          <Button
            variant="outlined"
            startIcon={<DownloadIcon />}
            onClick={handleExportProfile}
            data-testid="export-profile-button">
            {formatMessage({
              id: 'ImportObservationsWizard.SubmitStep.exportProfile'
            })}
          </Button>
        )}
      </Box>
    </Box>
  );
};

export default SubmitStep;
