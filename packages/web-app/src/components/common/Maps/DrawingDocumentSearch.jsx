import { useState } from 'react';
import { Autocomplete, Button, Stack } from '@mui/material';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import { useEntitySearch } from '@/hooks';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';

const DrawingDocumentSearch = ({ onSubmit, onSuccess }) => {
  const { formatMessage: t } = useIntl();
  const [selection, setSelection] = useState([]);
  const [busy, setBusy] = useState(false);
  const { results, setInputValue, isLoading, hasSearched, hasError } =
    useEntitySearch(['documents']);
  const submit = async () => {
    setBusy(true);
    try {
      await onSubmit(selection);
      onSuccess();
    } catch (_error) {
      // The mutation presents errors and refreshes any successful links.
      setBusy(false);
    }
  };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Autocomplete
        multiple
        options={results}
        loading={isLoading}
        disabled={busy}
        value={selection}
        onChange={(_, items) => setSelection(items)}
        onInputChange={(_, text) => setInputValue(text)}
        getOptionKey={option => option.id}
        getOptionLabel={doc =>
          `${doc.title || t({ id: 'Document' })} #${doc.id}`
        }
        isOptionEqualToValue={(a, b) => a.id === b.id}
        filterSelectedOptions
        filterOptions={options => options}
        noOptionsText={
          hasSearched
            ? t({ id: 'No results' })
            : t(
                { id: 'Type at least {nbOfChars} character(s)' },
                { nbOfChars: AUTOCOMPLETE_MIN_CHARACTERS }
              )
        }
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            label={t({ id: 'Documents' })}
            loading={isLoading}
            hasError={hasError}
            testId="drawing-document-search"
          />
        )}
      />
      <Button
        sx={{ alignSelf: 'flex-end' }}
        variant="contained"
        loading={busy}
        disabled={!selection.length}
        onClick={submit}>
        {t({ id: 'Associate' })}
      </Button>
    </Stack>
  );
};
DrawingDocumentSearch.propTypes = {
  onSubmit: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired
};
export default DrawingDocumentSearch;
