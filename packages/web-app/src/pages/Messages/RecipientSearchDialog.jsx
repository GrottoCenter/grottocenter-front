import { useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Autocomplete, Button, TextField } from '@mui/material';

import StandardDialog from '@/components/common/StandardDialog';
import { useEntitySearch } from '@/hooks';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';
import { DEFAULT_DELETED_CAVER_ID } from '@/utils/personConstants';

const PERSON_ENTITIES = ['persons'];
const CAVER_FILTER = { type: 'CAVER' };

const RecipientSearchDialog = ({ onClose, onSelect }) => {
  const { formatMessage } = useIntl();
  const myCaverId = useSelector(state => state.login.authTokenDecoded?.id);
  const {
    inputValue,
    setInputValue,
    results,
    isLoading,
    hasSearched,
    hasError
  } = useEntitySearch(PERSON_ENTITIES, { filter: CAVER_FILTER });

  const suggestions = (hasSearched ? results : []).filter(
    option =>
      Number(option.id) !== Number(myCaverId) &&
      Number(option.id) !== DEFAULT_DELETED_CAVER_ID &&
      option.type !== 'AUTHOR'
  );
  const canSearch = inputValue.trim().length >= AUTOCOMPLETE_MIN_CHARACTERS;

  return (
    <StandardDialog
      open
      onClose={onClose}
      title={formatMessage({ id: 'New Message' })}
      fullScreenOnMobile
      slotProps={{ paper: { 'data-testid': 'message-recipient-search' } }}
      actions={
        <Button onClick={onClose} variant="outlined">
          {formatMessage({ id: 'Cancel' })}
        </Button>
      }>
      <Autocomplete
        sx={{ mt: 0.5 }}
        value={null}
        inputValue={inputValue}
        onChange={(_event, selection) => {
          if (selection) onSelect(selection.id);
        }}
        onInputChange={(_event, value, reason) => {
          if (reason === 'input' || reason === 'clear') setInputValue(value);
        }}
        options={suggestions}
        filterOptions={options => options}
        getOptionKey={option => option.id}
        getOptionLabel={option => `${option.nickname} (${option.id})`}
        clearOnBlur={false}
        loading={isLoading || (!hasSearched && canSearch)}
        loadingText={formatMessage({ id: 'Loading ...' })}
        noOptionsText={
          canSearch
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
            error={hasError}
            helperText={
              hasError && formatMessage({ id: 'messages.recipientSearchError' })
            }
          />
        )}
      />
    </StandardDialog>
  );
};

RecipientSearchDialog.propTypes = {
  onClose: PropTypes.func.isRequired,
  onSelect: PropTypes.func.isRequired
};

export default RecipientSearchDialog;
