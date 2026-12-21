import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useController, useForm } from 'react-hook-form';
import { Autocomplete, Button, Stack } from '@mui/material';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import { entityOptionForSelector } from '@/helpers/Entity';
import { useEntitySearch, useOnlineStatus } from '@/hooks';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '@/conf/config';
import idNameType from '@/types/idName.type';

const SEARCH_ENTITIES = { network: ['caves'], massif: ['massifs'] };

const LocationAssociationForm = ({
  type,
  linkedMassifs,
  onSubmit,
  isPending
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const isMassif = type === 'massif';
  const isAvailable = entity =>
    isMassif
      ? !linkedMassifs?.some(massif => String(massif.id) === String(entity.id))
      : entity.nbEntrances > 1;
  const { control, handleSubmit } = useForm({
    defaultValues: { location: null },
    mode: 'onTouched'
  });
  const { field, fieldState } = useController({
    control,
    name: 'location',
    rules: {
      required: formatMessage({ id: 'Required' }),
      validate: entity =>
        isAvailable(entity) || formatMessage({ id: 'Required' })
    }
  });
  const { inputValue, setInputValue, results, isLoading, hasError } =
    useEntitySearch(SEARCH_ENTITIES[type], { skipQuery: field.value?.name });

  return (
    <Stack
      component="form"
      noValidate
      onSubmit={handleSubmit(({ location }) => onSubmit(Number(location.id)))}
      direction={{ xs: 'column', sm: 'row' }}
      sx={{ gap: 1, alignItems: 'flex-start', my: 1 }}>
      <Autocomplete
        fullWidth
        disabled={isPending}
        options={results.filter(isAvailable)}
        filterOptions={options => options}
        loading={isLoading}
        value={field.value}
        inputValue={inputValue}
        onInputChange={(_event, value, reason) => {
          if (reason === 'input' && field.value) field.onChange(null);
          setInputValue(value);
        }}
        onChange={(_event, value) => field.onChange(value)}
        getOptionLabel={entity => entity.name}
        getOptionKey={entity => String(entity.id)}
        isOptionEqualToValue={(option, value) =>
          String(option.id) === String(value.id)
        }
        renderOption={entityOptionForSelector}
        noOptionsText={
          inputValue.length >= AUTOCOMPLETE_MIN_CHARACTERS
            ? formatMessage({ id: 'No results' })
            : formatMessage(
                { id: 'Type at least {nbOfChars} character(s)' },
                { nbOfChars: AUTOCOMPLETE_MIN_CHARACTERS }
              )
        }
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            label={formatMessage({ id: isMassif ? 'Massif' : 'Network' })}
            placeholder={formatMessage({
              id: isMassif ? 'Search for a massif...' : 'Search for a network'
            })}
            required
            loading={isLoading}
            name={field.name}
            inputRef={field.ref}
            onBlur={field.onBlur}
            hasError={hasError}
            errorMessage={fieldState.error?.message}
          />
        )}
      />
      <OfflineDisabled>
        <Button
          data-testid={`confirm-${type}-association`}
          type="submit"
          variant="contained"
          sx={{ mt: { sm: 1 } }}
          disabled={!isOnline || isPending}>
          {formatMessage({ id: 'Associate' })}
        </Button>
      </OfflineDisabled>
    </Stack>
  );
};

LocationAssociationForm.propTypes = {
  type: PropTypes.oneOf(['network', 'massif']).isRequired,
  linkedMassifs: PropTypes.arrayOf(idNameType),
  onSubmit: PropTypes.func.isRequired,
  isPending: PropTypes.bool.isRequired
};

export default LocationAssociationForm;
