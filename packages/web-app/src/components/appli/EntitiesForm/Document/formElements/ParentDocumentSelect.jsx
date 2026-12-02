import { useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Stack,
  Typography
} from '@mui/material';
import FieldHelperText from '@/components/common/Form/FieldHelperText';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import { entityOptionForSelector } from '@/helpers/Entity';
import { useEntitySearch } from '@/hooks';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';
import {
  filterParentDocumentResults,
  getDocumentTypeIcon,
  getParentDocumentType
} from '@/utils/documentTypeHelpers';
import { DocumentFormContext } from '../Provider';

const DOCUMENTS = ['documents'];
const getDocumentName = document => document.title || String(document.id);

const ParentDocumentSelect = ({
  helperContent,
  labelText,
  required = false,
  searchLabelText
}) => {
  const { formatMessage } = useIntl();
  const { document, invalidField, selectParent } =
    useContext(DocumentFormContext);
  const value = document.parent;
  const { parentSelectionError, isParentPending } = document;
  const parentType = getParentDocumentType(document.type);
  const filter = useMemo(
    () => (parentType ? { type: parentType } : {}),
    [parentType]
  );
  const { inputValue, setInputValue, results, isLoading, hasError } =
    useEntitySearch(DOCUMENTS, {
      filter,
      skipQuery: value?.title
    });
  const options =
    value && !results.some(option => String(option.id) === String(value.id))
      ? [value, ...results]
      : results;
  const TypeIcon = getDocumentTypeIcon(parentType ?? value?.type);
  const emptyText =
    inputValue.trim().length >= AUTOCOMPLETE_MIN_CHARACTERS
      ? formatMessage({ id: 'No results' })
      : formatMessage(
          { id: 'Type at least {nbOfChars} character(s)' },
          { nbOfChars: AUTOCOMPLETE_MIN_CHARACTERS }
        );

  return (
    <Box sx={{ width: '100%', minWidth: 0 }} data-testid="document-parent">
      {helperContent && <FieldHelperText>{helperContent}</FieldHelperText>}
      <Autocomplete
        fullWidth
        openOnFocus
        value={value}
        inputValue={inputValue}
        options={filterParentDocumentResults(options, document.id)}
        loading={isLoading}
        loadingText={formatMessage({ id: 'Loading ...' })}
        getOptionLabel={getDocumentName}
        renderOption={(props, option) =>
          entityOptionForSelector(props, { ...option, _type: 'documents' })
        }
        isOptionEqualToValue={(option, selected) =>
          String(option.id) === String(selected.id)
        }
        filterOptions={available => available}
        onInputChange={(_event, next) => setInputValue(next)}
        onChange={(_event, next) => {
          selectParent(next);
          setInputValue(next?.title ?? '');
        }}
        noOptionsText={
          hasError
            ? formatMessage({ id: 'entityCreation.searchFailed' })
            : emptyText
        }
        slotProps={{ listbox: { sx: { p: 0 } } }}
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            label={labelText}
            placeholder={searchLabelText}
            required={required && !value}
            hasError={hasError}
            errorMessage={
              invalidField === 'parent'
                ? formatMessage(
                    { id: 'documentForm.checkField' },
                    { field: labelText }
                  )
                : undefined
            }
            loading={isLoading}
            testId="document-parent-search"
            selectedIcon={
              (parentType || value) && (
                <TypeIcon
                  fontSize="small"
                  color="primary"
                  data-testid="document-type-icon"
                />
              )
            }
          />
        )}
      />
      {isParentPending && (
        <Alert role="status" severity="info" sx={{ mt: 1 }}>
          {formatMessage({ id: 'documentForm.loadingParent' })}
        </Alert>
      )}
      {parentSelectionError && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          <Stack spacing={0.5}>
            <Typography variant="body2">
              {formatMessage({ id: parentSelectionError.message })}
            </Typography>
            {parentSelectionError.retrySelection && (
              <Button
                type="button"
                size="small"
                sx={{ alignSelf: 'flex-start', minHeight: { xs: 44, sm: 32 } }}
                onClick={() =>
                  selectParent(parentSelectionError.retrySelection, {
                    isAutomatic: true
                  })
                }>
                {formatMessage({ id: 'Retry' })}
              </Button>
            )}
          </Stack>
        </Alert>
      )}
    </Box>
  );
};

ParentDocumentSelect.propTypes = {
  helperContent: PropTypes.node,
  labelText: PropTypes.string.isRequired,
  required: PropTypes.bool,
  searchLabelText: PropTypes.string.isRequired
};

export default ParentDocumentSelect;
