import { useState, useEffect, useRef } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { styled } from '@mui/material/styles';
import {
  Button,
  Box,
  Card,
  Stack,
  IconButton,
  FormHelperText,
  Typography,
  CircularProgress
} from '@mui/material';
import RestoreIcon from '@mui/icons-material/RestoreFromTrashRounded';
import DeleteIcon from '@mui/icons-material/DeleteRounded';
import DeleteForeverIcon from '@mui/icons-material/DeleteForeverRounded';
import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import EntityId from '@/components/common/EntityId';
import {
  DELETED_ENTITY_REDIRECT_KINDS,
  getDeletedEntityRedirectUrl
} from '@/utils/deletedEntityRedirect';
import { DELETED_ENTITIES } from '@/utils/deletedEntityTypes';
import { useDeletedEntityRedirectTarget } from '@/hooks/useDeletedEntityRedirectTarget';
import { useNotification } from '@/hooks/useNotification';
import {
  useOnlineStatus,
  useDebounce,
  usePoints,
  useQuickSearch
} from '../../../hooks';

import StandardDialog from '../StandardDialog';
import ActionButton from '../ActionButton';
import FormSubmissionError from '../FormSubmissionError';
import OfflineDisabled from '../OfflineDisabled';
import CustomIcon from '../CustomIcon';
import Alert from '../Alert';
import AppLink from '../AppLink';
import AuthorAndDate from '../Contribution/AuthorAndDate';
import Layout from '../Layouts/Fixed/FixedContent';
import { Property } from '../Properties';

import { nomelizeSearchEntity, EntityIcon } from '../../../helpers/Entity';
import AutoCompleteSearch from '../AutoCompleteSearch';

export { DELETED_ENTITIES };

const isCurrentEntity = (candidate, entityId) =>
  candidate?.id != null &&
  entityId != null &&
  String(candidate.id) === String(entityId);

const StyledEntityIcon = styled(EntityIcon)`
  float: left;
`;

const RedirectTargetLoader = ({
  entityType,
  entityId,
  redirectId,
  onResolved
}) => {
  const query = useDeletedEntityRedirectTarget(entityType.str, redirectId);
  useEffect(() => {
    if (!query?.isPaused && (query?.isPending || query?.isFetching)) return;
    const target = query?.data;
    const titleField =
      { Document: 'title', Point: 'label' }[entityType.str] ?? 'name';
    const isValid =
      !query?.error &&
      !query?.isPaused &&
      target?.id != null &&
      String(target.id) === String(redirectId) &&
      !isCurrentEntity(target, entityId) &&
      !target.isDeleted &&
      !target.redirectTo &&
      Boolean(target[titleField]);
    onResolved(
      isValid
        ? nomelizeSearchEntity({
            ...target,
            _type: entityType.searchType,
            nbEntrances: target.nbEntrances ?? target.entrances?.length,
            type: target.type?.name ?? target.type
          })
        : null
    );
  }, [
    query?.data,
    query?.error,
    query?.isPending,
    query?.isFetching,
    query?.isPaused,
    entityType.searchType,
    entityType.str,
    entityId,
    redirectId,
    onResolved
  ]);
  return <CircularProgress size={24} />;
};

export const DeletedCard = ({
  entityType,
  entity,
  isLoading,
  error = null,
  onRestorePress,
  onPermanentDeletePress,
  standalone = true
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const entityI18n = formatMessage({ id: entityType.str });
  const entityValues = { entityFmt: entityI18n, entityKind: entityType.str };
  const redirectToUrl = getDeletedEntityRedirectUrl(
    entityType,
    entity.redirectTo
  );

  const hasActions =
    !!redirectToUrl ||
    !!onRestorePress ||
    !!onPermanentDeletePress ||
    isLoading;

  const content = (
    <>
      <FormSubmissionError error={error} />
      <Alert
        disableMargins
        severity="warning"
        title={formatMessage(
          {
            id: 'deleted-card-intro-message',
            defaultMessage: 'This {entityFmt} has been deleted'
          },
          entityValues
        )}
        content={
          <>
            {!!entity.location && (
              <Property
                label={formatMessage({ id: 'Location' })}
                value={entity.location}
              />
            )}
            <Box
              sx={{
                mt: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start'
              }}>
              <AuthorAndDate
                author={entity.author}
                date={entity.dateInscription}
              />
              {entity.reviewer && (
                <AuthorAndDate
                  author={entity.reviewer}
                  date={entity.dateReviewed}
                  verb="Updated"
                />
              )}
            </Box>
          </>
        }
      />
      {hasActions && (
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{
            flexWrap: 'wrap',
            alignItems: 'center',
            mt: 2
          }}>
          {!!redirectToUrl && (
            <Button
              variant="outlined"
              color="primary"
              component={AppLink}
              nativeButton={false}
              to={redirectToUrl}
              startIcon={<SubdirectoryArrowRightIcon />}>
              {formatMessage(
                {
                  id: 'deleted-card-go-to-related-btn',
                  defaultMessage: 'Go to the linked {entityFmt}'
                },
                entityValues
              )}
            </Button>
          )}
          {isLoading && <CircularProgress size={28} />}
          {!!onRestorePress && !isLoading && (
            <OfflineDisabled>
              <Button
                disabled={!isOnline}
                variant="outlined"
                color="secondary"
                onClick={() => onRestorePress()}
                startIcon={<RestoreIcon />}>
                {formatMessage({ id: 'Restore' })}
              </Button>
            </OfflineDisabled>
          )}
          {!!onPermanentDeletePress && !isLoading && (
            <OfflineDisabled>
              <Button
                disabled={!isOnline}
                color="error"
                onClick={() => onPermanentDeletePress()}
                startIcon={<DeleteForeverIcon />}>
                {formatMessage({ id: 'Permanently delete' })}
              </Button>
            </OfflineDisabled>
          )}
        </Stack>
      )}
    </>
  );

  if (!standalone) return content;

  return <Card sx={{ p: 2 }}>{content}</Card>;
};

export const Deleted = ({ entityType, entity }) => (
  <Layout
    title={entity.name ?? entity.label}
    content={
      <DeletedCard entityType={entityType} entity={entity} standalone={false} />
    }
  />
);

const DeleteConfirmationDialogContent = ({
  entityType,
  entityId,
  entityName,
  entityIcon,
  entityIconType = entityType.iconType,
  isOpen,
  isLoading,
  error = null,
  isPermanent,
  existingRedirectId,
  onClose,
  onConfirmation,
  isSearchMandatory = false,
  successMessageId = 'Deleted',
  consequences = null,
  isConfirmationDisabled = false
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const { onSuccess } = useNotification();
  const isConfirming = useRef(false);
  const canSelectRedirect = Boolean(entityType.searchType);
  const isPoint = entityType.str === DELETED_ENTITY_REDIRECT_KINDS.POINT;
  const [inputValue, setInputValue] = useState('');
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [hasEditedSelection, setHasEditedSelection] = useState(false);
  const [redirectStatus, setRedirectStatus] = useState('unresolved');
  const supportsPrefill = Object.values(DELETED_ENTITY_REDIRECT_KINDS).includes(
    entityType.str
  );
  const shouldPrefill =
    isOpen &&
    isPermanent &&
    supportsPrefill &&
    existingRedirectId != null &&
    existingRedirectId !== '';
  const isResolvingRedirect =
    shouldPrefill && !hasEditedSelection && redirectStatus === 'unresolved';
  const hasRedirectError = redirectStatus === 'error';
  const isRedirectInterrupted = redirectStatus === 'abandoned';
  const needsRedirectDecision = hasRedirectError || isRedirectInterrupted;
  const isConfirmationBlocked =
    isConfirmationDisabled ||
    !isOnline ||
    isResolvingRedirect ||
    needsRedirectDecision ||
    (isSearchMandatory && !selectedEntity);
  const handleClose = () => {
    if (!isLoading && !isConfirming.current) onClose();
  };
  const handleConfirmation = async () => {
    if (isLoading || isConfirming.current || isConfirmationBlocked) return;
    // React Query's pending render can lag behind two clicks in the same tick.
    isConfirming.current = true;
    try {
      await onConfirmation(selectedEntity);
      onSuccess(formatMessage({ id: successMessageId }));
      onClose();
    } catch (confirmationError) {
      // The mutation error is rendered inline; retain the selection for retry.
      console.error('Deletion failed:', confirmationError);
    } finally {
      isConfirming.current = false;
    }
  };

  const debouncedInput = useDebounce(inputValue);
  const quickSearch = useQuickSearch({
    query: debouncedInput,
    entities: canSelectRedirect && !isPoint ? [entityType.searchType] : [],
    enabled: canSelectRedirect && !isPoint && isOpen,
    // Preserve the legacy `debouncedInput.length > 2` threshold — the hook
    // defaults to AUTOCOMPLETE_MIN_CHARACTERS (2), which would fire one
    // character earlier than the pre-migration behavior of this dialog.
    minChars: 3
  });
  const pointSearch = usePoints({
    query: debouncedInput,
    enabled: isPoint && isOpen && Boolean(debouncedInput.trim())
  });
  const {
    data,
    error: searchError,
    isFetching: isSearchLoading
  } = isPoint ? pointSearch : quickSearch;
  const results = isPoint
    ? (data?.points ?? [])
        .filter(point => !point.isDeleted && !point.redirectTo)
        .map(point => ({ ...point, _type: entityType.searchType }))
    : (data?.results ?? []);
  const suggestions = results.filter(
    suggestion => !isCurrentEntity(suggestion, entityId)
  );

  const handleSelection = selection => {
    if (
      isLoading ||
      isConfirming.current ||
      isCurrentEntity(selection, entityId)
    )
      return;
    if (selection) {
      setHasEditedSelection(true);
      setRedirectStatus('resolved');
      setSelectedEntity(nomelizeSearchEntity(selection));
    }
    setInputValue('');
  };

  const entityFmt = formatMessage({ id: entityType.str });
  const SelectedEntityIcon = selectedEntity?.IconComponent;
  const entityValues = { entityFmt, entityKind: entityType.str };
  let actionButtonTitle = formatMessage({ id: 'Delete' });
  if (isPermanent) {
    actionButtonTitle =
      selectedEntity || isSearchMandatory
        ? formatMessage({ id: 'Merge and permanently delete' })
        : formatMessage({ id: 'Permanently delete' });
  }

  let searchTitle;
  if (!isPermanent) {
    searchTitle = formatMessage(
      {
        id: 'delete-confirmation-redirect',
        defaultMessage:
          'Optionally, select another {entityFmt} where visitors will be redirected to:'
      },
      entityValues
    );
  } else {
    searchTitle = isSearchMandatory
      ? formatMessage(
          {
            id: 'delete-permanent-merge-mandatory',
            defaultMessage:
              'Select another {entityFmt} where linked entities will be merged in:'
          },
          entityValues
        )
      : formatMessage(
          {
            id: 'delete-permanent-merge-optional',
            defaultMessage:
              'Optionally, select another {entityFmt} where linked entities will be merged in:'
          },
          entityValues
        );
  }

  let searchSectionId = 'delete-confirmation-redirect-label';
  if (isPermanent) {
    searchSectionId = isSearchMandatory
      ? 'delete-confirmation-merge-required-label'
      : 'delete-confirmation-merge-optional-label';
  }

  return (
    <StandardDialog
      fullScreenOnMobile
      open={isOpen}
      onClose={handleClose}
      isBusy={isLoading}
      title={formatMessage(
        {
          id: isPermanent
            ? 'delete-permanent-confirmation-dialog'
            : 'delete-confirmation-dialog',
          defaultMessage: isPermanent
            ? 'Permanently delete this {entityFmt}?'
            : 'Delete this {entityFmt}?'
        },
        entityValues
      )}
      actions={
        <>
          <Button
            variant="outlined"
            onClick={handleClose}
            disabled={isLoading}
            autoFocus>
            {formatMessage({ id: 'Cancel' })}
          </Button>
          <OfflineDisabled>
            <ActionButton
              variant="contained"
              color="error"
              icon={isPermanent ? <DeleteForeverIcon /> : <DeleteIcon />}
              label={actionButtonTitle}
              loading={isLoading}
              aria-busy={isLoading}
              disabled={isConfirmationBlocked}
              onClick={handleConfirmation}
            />
          </OfflineDisabled>
        </>
      }>
      <Stack spacing={2}>
        <FormSubmissionError error={error} />
        {(entityName || entityId != null) && (
          <Stack
            data-testid="deletion-source"
            direction="row"
            spacing={1}
            sx={{
              alignItems: 'center',
              p: 1.5,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              bgcolor: 'background.paper'
            }}>
            {(entityIcon || entityIconType) && (
              <Box aria-hidden="true" sx={{ flexShrink: 0 }}>
                {entityIcon || (
                  <CustomIcon type={entityIconType} size={28} alt="" />
                )}
              </Box>
            )}
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="h5" component="p">
                {entityName}
              </Typography>
              <EntityId id={entityId} label={entityName} stacked />
            </Box>
          </Stack>
        )}
        <Typography>
          {formatMessage(
            {
              id: isPermanent
                ? 'delete-confirmation-permanent-effect'
                : 'delete-confirmation-soft-effect',
              defaultMessage: isPermanent
                ? 'This action is irreversible.'
                : 'This item will be marked as deleted. It can be restored.'
            },
            entityValues
          )}
        </Typography>
        {consequences}
        {isPermanent &&
          (entityType.str === DELETED_ENTITIES.entrance.str ||
            entityType.str === DELETED_ENTITIES.network.str) && (
            <Typography variant="body2" color="text.secondary">
              {formatMessage({ id: 'scientificData.permanentDelete' })}
            </Typography>
          )}
        {canSelectRedirect && (
          <Stack
            component="fieldset"
            disabled={isLoading}
            spacing={1}
            sx={{
              m: 0,
              p: 0,
              minWidth: 0,
              border: 0,
              pt: 2,
              borderTop: 1,
              borderColor: 'divider'
            }}>
            <Typography variant="h5" component="p">
              {formatMessage({ id: searchSectionId })}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {searchTitle}
            </Typography>
            {isResolvingRedirect && (
              <RedirectTargetLoader
                entityType={entityType}
                entityId={entityId}
                redirectId={existingRedirectId}
                onResolved={target => {
                  setSelectedEntity(target);
                  setRedirectStatus(target ? 'resolved' : 'error');
                }}
              />
            )}
            {needsRedirectDecision && (
              <Stack spacing={1}>
                <FormHelperText error role="alert">
                  {formatMessage({
                    id: isRedirectInterrupted
                      ? 'delete-confirmation-redirect-interrupted'
                      : 'delete-confirmation-redirect-unavailable'
                  })}
                </FormHelperText>
                {!isSearchMandatory && (
                  <Button
                    onClick={() => {
                      setHasEditedSelection(true);
                      setRedirectStatus('resolved');
                    }}>
                    {formatMessage({ id: 'delete-confirmation-change-target' })}
                  </Button>
                )}
              </Stack>
            )}
            {shouldPrefill && selectedEntity && !hasEditedSelection && (
              <Typography variant="body2" color="text.secondary">
                {formatMessage({ id: 'delete-confirmation-existing-redirect' })}
              </Typography>
            )}
            {!selectedEntity && (
              <>
                <AutoCompleteSearch
                  hasFullWidthResults
                  disabled={isLoading}
                  onInputChange={value => {
                    if (value) {
                      // Abandoning hydration must not silently authorize
                      // deletion without the existing merge destination.
                      if (isResolvingRedirect) setRedirectStatus('abandoned');
                      setHasEditedSelection(true);
                    }
                    setInputValue(value);
                  }}
                  onSelection={handleSelection}
                  hasError={!!searchError}
                  isLoading={isSearchLoading}
                  noOptionsText={
                    isPoint ? formatMessage({ id: 'No results' }) : null
                  }
                  label={formatMessage(
                    {
                      id: `Search for a {entityFmt}`,
                      defaultMessage: `Search for a {entityFmt}`
                    },
                    entityValues
                  )}
                  inputValue={inputValue}
                  suggestions={suggestions}
                />
                {!!searchError && (
                  <FormHelperText error role="alert">
                    {formatMessage({
                      id: 'Unable to search for a replacement. Please try again.'
                    })}
                  </FormHelperText>
                )}
              </>
            )}

            {selectedEntity && (
              <Box
                sx={{
                  p: 1,
                  bgcolor: 'background.paper',
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 1
                }}>
                {selectedEntity.iconSrc && (
                  <StyledEntityIcon src={selectedEntity.iconSrc} />
                )}
                {SelectedEntityIcon && (
                  <StyledEntityIcon as={SelectedEntityIcon} color="primary" />
                )}
                <IconButton
                  disabled={isLoading}
                  aria-label={formatMessage({ id: 'remove' })}
                  sx={{
                    float: 'right',
                    padding: selectedEntity?.subtitle ? 1 : 0.25
                  }}
                  onClick={() => {
                    setHasEditedSelection(true);
                    setSelectedEntity(null);
                  }}>
                  <CloseRoundedIcon />
                </IconButton>
                <Typography variant="subtitle1" sx={{ lineHeight: 1.2 }}>
                  {selectedEntity.title}
                  {isPoint && ` (#${selectedEntity.id})`}
                </Typography>
                <EntityId
                  id={selectedEntity.id}
                  label={selectedEntity.title}
                  stacked
                />
                <Typography variant="body2">
                  {selectedEntity.subtitle}
                </Typography>
              </Box>
            )}
          </Stack>
        )}
      </Stack>
    </StandardDialog>
  );
};

DeletedCard.propTypes = {
  entityType: PropTypes.shape({
    str: PropTypes.string,
    iconType: PropTypes.string,
    url: PropTypes.string,
    searchType: PropTypes.string
  }),

  entity: PropTypes.shape({
    redirectTo: PropTypes.number,
    name: PropTypes.string,
    label: PropTypes.string,
    author: PropTypes.shape({
      id: PropTypes.number,
      nickname: PropTypes.string
    }),
    dateInscription: PropTypes.oneOfType([
      PropTypes.instanceOf(Date),
      PropTypes.string
    ]),
    reviewer: PropTypes.shape({
      id: PropTypes.number,
      nickname: PropTypes.string
    }),
    dateReviewed: PropTypes.oneOfType([
      PropTypes.instanceOf(Date),
      PropTypes.string
    ]),
    location: PropTypes.string
  }),

  isLoading: PropTypes.bool,
  error: FormSubmissionError.propTypes.error,
  onRestorePress: PropTypes.func,
  onPermanentDeletePress: PropTypes.func,
  standalone: PropTypes.bool
};

Deleted.propTypes = {
  entityType: DeletedCard.propTypes.entityType,
  entity: DeletedCard.propTypes.entity
};

export const DeleteConfirmationDialog = props => {
  const { isOpen, entityType, entityId, isPermanent } = props;
  const [session, setSession] = useState({ isOpen, opening: 0 });
  // Track reopening before rendering children so a previous selection is never
  // actionable in the new session. Keep the dialog mounted during its exit.
  if (session.isOpen !== isOpen) {
    setSession({ isOpen, opening: session.opening + (isOpen ? 1 : 0) });
  }
  // A new opening/source/mode starts a new selection session. Late query
  // responses from a previous session cannot restore a discarded selection.
  return (
    <DeleteConfirmationDialogContent
      key={`${entityType.str}:${entityId}:${isPermanent}:${session.opening}`}
      {...props}
    />
  );
};

DeleteConfirmationDialogContent.propTypes = {
  entityType: DeletedCard.propTypes.entityType.isRequired,
  entityId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  entityName: PropTypes.string,
  entityIcon: PropTypes.node,
  entityIconType: PropTypes.string,
  isOpen: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
  error: FormSubmissionError.propTypes.error,
  isPermanent: PropTypes.bool.isRequired,
  existingRedirectId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onClose: PropTypes.func.isRequired,
  onConfirmation: PropTypes.func.isRequired,
  isSearchMandatory: PropTypes.bool,
  successMessageId: PropTypes.string,
  consequences: PropTypes.node,
  isConfirmationDisabled: PropTypes.bool
};

DeleteConfirmationDialog.propTypes = DeleteConfirmationDialogContent.propTypes;

RedirectTargetLoader.propTypes = {
  entityType: DeletedCard.propTypes.entityType.isRequired,
  entityId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  redirectId: PropTypes.oneOfType([PropTypes.number, PropTypes.string])
    .isRequired,
  onResolved: PropTypes.func.isRequired
};
