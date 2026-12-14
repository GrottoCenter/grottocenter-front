import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  TextField,
  Typography
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';

import FetchErrorState from '@/components/common/FetchErrorState';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import StandardDialog from '@/components/common/StandardDialog';
import {
  useEntitySearch,
  useOnlineStatus,
  usePerson,
  useSendMessage
} from '@/hooks';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';
import { DEFAULT_DELETED_CAVER_ID } from '@/utils/personConstants';
import MessageParticipant from './MessageParticipant';

const PERSON_ENTITIES = ['persons'];
const CAVER_FILTER = { type: 'CAVER' };
const MAX_MESSAGE_LENGTH = 5000;

const ComposeDialog = ({ onClose, onSent, prefilledRecipientId }) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const myCaverId = useSelector(state => state.login.authTokenDecoded?.id);
  const [recipientId, setRecipientId] = useState(prefilledRecipientId ?? null);
  const [body, setBody] = useState('');
  const [sendError, setSendError] = useState(null);
  const isSendingRef = useRef(false);
  const sendMessageMutation = useSendMessage();
  const isSending = sendMessageMutation.isPending;

  const {
    inputValue: recipientInput,
    setInputValue: setRecipientInput,
    results: searchResults,
    isLoading: isSearchLoading,
    hasSearched,
    hasError: searchError
  } = useEntitySearch(PERSON_ENTITIES, {
    filter: CAVER_FILTER,
    enabled: !recipientId
  });

  const canLoadRecipient =
    /^[1-9]\d*$/.test(recipientId ?? '') &&
    Number.isSafeInteger(Number(recipientId)) &&
    Number(recipientId) !== Number(myCaverId) &&
    Number(recipientId) !== DEFAULT_DELETED_CAVER_ID;
  const {
    data: person,
    isSuccess: isPersonLoaded,
    error: personError,
    fetchStatus,
    refetch: refetchRecipient
  } = usePerson(canLoadRecipient ? recipientId : undefined);

  const isRecipientUnavailable =
    !canLoadRecipient ||
    personError?.status === 404 ||
    personError?.status === 403 ||
    (isPersonLoaded &&
      (!person ||
        String(person.id) !== recipientId ||
        person.type === 'AUTHOR' ||
        person.isBanned ||
        person.isDeleted));
  const isRecipientPaused = fetchStatus === 'paused';
  const recipient =
    !isRecipientUnavailable && !personError && !isRecipientPaused
      ? person
      : null;
  const canSend = Boolean(
    recipient && body.trim() && body.length <= MAX_MESSAGE_LENGTH && isOnline
  );

  const handleChangeRecipient = () => {
    setRecipientId(null);
    setRecipientInput('');
    setSendError(null);
  };

  const handleSend = async () => {
    if (!canSend || isSendingRef.current) return;
    isSendingRef.current = true;
    setSendError(null);

    try {
      const message = await sendMessageMutation.mutateAsync({
        recipientId,
        body: body.trim()
      });
      onSent(message?.conversation);
    } catch (error) {
      setSendError(
        error.status === 404 || error.status === 403
          ? 'messages.recipientUnavailable'
          : 'Failed to send message.'
      );
    } finally {
      isSendingRef.current = false;
    }
  };

  const suggestions = (hasSearched ? searchResults : []).filter(
    option =>
      Number(option.id) !== Number(myCaverId) &&
      Number(option.id) !== DEFAULT_DELETED_CAVER_ID &&
      option.type !== 'AUTHOR'
  );

  return (
    <StandardDialog
      open
      onClose={onClose}
      isBusy={isSending}
      title={formatMessage({ id: 'New Message' })}
      fullScreenOnMobile
      actions={
        <>
          <Button onClick={onClose} disabled={isSending} variant="outlined">
            {formatMessage({ id: 'Cancel' })}
          </Button>
          {recipient && (
            <OfflineDisabled>
              <Button
                onClick={handleSend}
                variant="contained"
                color="primary"
                disabled={!canSend || isSending}
                startIcon={<SendIcon />}
                loading={isSending}
                loadingPosition="start">
                {formatMessage({ id: 'Send' })}
              </Button>
            </OfflineDisabled>
          )}
        </>
      }>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 0.5 }}>
        {!recipientId ? (
          <Autocomplete
            value={null}
            inputValue={recipientInput}
            onChange={(_event, selection) => {
              if (selection) setRecipientId(String(selection.id));
            }}
            onInputChange={(_event, value, reason) => {
              if (reason === 'input' || reason === 'clear') {
                setRecipientInput(value);
              }
            }}
            options={suggestions}
            filterOptions={options => options}
            getOptionKey={option => option.id}
            getOptionLabel={option => `${option.nickname} (${option.id})`}
            clearOnBlur={false}
            loading={
              isSearchLoading ||
              (!hasSearched &&
                recipientInput.trim().length >= AUTOCOMPLETE_MIN_CHARACTERS)
            }
            loadingText={formatMessage({ id: 'Loading ...' })}
            noOptionsText={
              recipientInput.trim().length >= AUTOCOMPLETE_MIN_CHARACTERS
                ? formatMessage({ id: 'No results' })
                : formatMessage(
                    { id: 'No result (enter at least {count} characters)' },
                    { count: AUTOCOMPLETE_MIN_CHARACTERS }
                  )
            }
            renderInput={params => (
              <TextField
                id={params.id}
                fullWidth={params.fullWidth}
                size={params.size}
                disabled={params.disabled}
                slotProps={params.slotProps}
                autoFocus
                label={formatMessage({ id: 'To' })}
                error={searchError}
                helperText={
                  searchError &&
                  formatMessage({ id: 'messages.recipientSearchError' })
                }
              />
            )}
          />
        ) : (
          <>
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 1,
                '& > :first-child': { flex: '1 1 12rem' }
              }}>
              {recipient ? (
                <MessageParticipant participant={recipient} />
              ) : (
                <Box>
                  {isRecipientUnavailable && (
                    <Alert severity="warning">
                      {formatMessage({ id: 'messages.recipientUnavailable' })}
                    </Alert>
                  )}
                  {!isRecipientUnavailable &&
                    (personError || isRecipientPaused) && (
                      <FetchErrorState
                        error={personError}
                        isPaused={isRecipientPaused}
                        onRetry={refetchRecipient}
                        messageId="messages.recipientProfileError"
                      />
                    )}
                  {!isRecipientUnavailable &&
                    !personError &&
                    !isRecipientPaused && (
                      <Box
                        role="status"
                        sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CircularProgress size={20} aria-hidden="true" />
                        <Typography variant="body2">
                          {formatMessage({ id: 'Loading ...' })}
                        </Typography>
                      </Box>
                    )}
                </Box>
              )}
              <Button
                autoFocus
                onClick={handleChangeRecipient}
                disabled={isSending}
                sx={{ minHeight: 44 }}>
                {formatMessage({ id: 'messages.changeRecipient' })}
              </Button>
            </Box>
            {recipient && (
              <TextField
                label={formatMessage({ id: 'Message body' })}
                multiline
                minRows={4}
                maxRows={10}
                fullWidth
                value={body}
                onChange={event => setBody(event.target.value)}
                disabled={isSending}
                slotProps={{
                  htmlInput: { maxLength: MAX_MESSAGE_LENGTH + 100 }
                }}
                error={body.length > MAX_MESSAGE_LENGTH}
                helperText={
                  body.length > MAX_MESSAGE_LENGTH
                    ? formatMessage({
                        id: 'Message exceeds 5000 characters limit.'
                      })
                    : `${body.length} / ${MAX_MESSAGE_LENGTH}`
                }
              />
            )}
            {sendError && (
              <Alert severity="error">{formatMessage({ id: sendError })}</Alert>
            )}
          </>
        )}
      </Box>
    </StandardDialog>
  );
};

ComposeDialog.propTypes = {
  onClose: PropTypes.func.isRequired,
  onSent: PropTypes.func.isRequired,
  prefilledRecipientId: PropTypes.string
};

export default ComposeDialog;
