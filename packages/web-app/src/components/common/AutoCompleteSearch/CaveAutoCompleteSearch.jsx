import { useEffect } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Autocomplete } from '@mui/material';

import { entranceTarget } from '@/components/appli/Point/association';
import EntityAutocompleteInput from './EntityAutocompleteInput';
import { useEntrance, useEntitySearch } from '../../../hooks';
import { entityOptionForSelector } from '../../../helpers/Entity';
import { AUTOCOMPLETE_MIN_CHARACTERS } from '../../../conf/config';

// Quicksearch entities: stable module-level reference.
const POINT_ENTITIES = ['entrances', 'caves'];
const CAVE_ENTITIES = ['caves'];

// Async single-select search of an existing entrance/network, on the standard
// MUI Autocomplete + quicksearch pattern used elsewhere in the app (see
// OrganizationAssociation). One field: it searches and, once a
// result is picked, displays it with a native clear button.
const getCaveLabel = cave => cave?.name || (cave?.id ? `#${cave.id}` : '');

const CaveAutoCompleteSearch = ({
  onSelection,
  onTargetUnavailable,
  pointTarget = false,
  value = null,
  required = false,
  disabled = false,
  label,
  name,
  onBlur,
  inputRef,
  error = false,
  helperText
}) => {
  const { formatMessage } = useIntl();
  const {
    inputValue,
    setInputValue,
    results,
    isLoading,
    hasError,
    hasSearched
  } = useEntitySearch(pointTarget ? POINT_ENTITIES : CAVE_ENTITIES, {
    skipQuery: getCaveLabel(value)
  });
  // An entrance hit does not tell us whether it belongs to a network.
  // Resolve only the current choice so a late response cannot replace a newer selection.
  const pendingEntranceId = value?.pendingEntranceId;
  const entrance = useEntrance(pendingEntranceId);
  const target =
    entrance.data?.id === pendingEntranceId
      ? entranceTarget(entrance.data)
      : null;
  useEffect(() => {
    if (
      !pendingEntranceId ||
      entrance.isFetching ||
      entrance.isError ||
      !entrance.data ||
      entrance.data.id !== pendingEntranceId
    )
      return;
    const resolved = entranceTarget(entrance.data);
    if (resolved) onSelection(resolved);
  }, [
    pendingEntranceId,
    entrance.data,
    entrance.isFetching,
    entrance.isError,
    onSelection
  ]);
  const isTargetUnavailable =
    Boolean(pendingEntranceId) &&
    !entrance.isFetching &&
    (!target || entrance.isError);
  useEffect(() => {
    if (isTargetUnavailable) onTargetUnavailable?.();
  }, [isTargetUnavailable, onTargetUnavailable, pendingEntranceId]);
  const options = pointTarget
    ? results
        .filter(
          item =>
            !item.isDeleted &&
            !item.redirectTo &&
            (item._type === 'entrances' ||
              (item._type === 'caves' && item.nbEntrances > 1))
        )
        .map(item => ({
          ...item,
          type: item._type === 'entrances' ? 'entrance' : 'network'
        }))
    : results;
  const choose = option => {
    if (!pointTarget || !option) {
      onSelection(option);
      return;
    }
    const { id, type, name: targetName } = option;
    if (type === 'entrance') {
      onSelection({ pendingEntranceId: Number(id), name: targetName });
    } else {
      onSelection({
        id: Number(id),
        name: targetName,
        type
      });
    }
  };
  return (
    <Autocomplete
      fullWidth
      disabled={disabled}
      value={value}
      options={!pointTarget || hasSearched ? options : []}
      loading={isLoading}
      inputValue={inputValue}
      onInputChange={(_event, newInput) => setInputValue(newInput)}
      onChange={(_event, newValue) => choose(newValue)}
      getOptionLabel={getCaveLabel}
      getOptionKey={option => `${String(option.type)}:${option.id}`}
      renderOption={entityOptionForSelector}
      isOptionEqualToValue={(option, val) =>
        (!pointTarget || option.type === val.type) &&
        String(option?.id) === String(val?.id)
      }
      // The server already filters; keep every returned option.
      filterOptions={x => x}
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
          required={required}
          hasError={Boolean(hasError || error || isTargetUnavailable)}
          errorMessage={
            isTargetUnavailable
              ? formatMessage({ id: 'points.targetUnavailable' })
              : helperText
          }
          inputRef={inputRef}
          name={name}
          onBlur={onBlur}
          loading={isLoading || entrance.isFetching}
          label={label ?? formatMessage({ id: 'Entrance or network' })}
          placeholder={formatMessage({
            id: 'Search for an entrance or network'
          })}
        />
      )}
    />
  );
};

CaveAutoCompleteSearch.propTypes = {
  pointTarget: PropTypes.bool,
  onSelection: PropTypes.func.isRequired,
  onTargetUnavailable: PropTypes.func,
  required: PropTypes.bool,
  disabled: PropTypes.bool,
  label: PropTypes.string,
  name: PropTypes.string,
  onBlur: PropTypes.func,
  inputRef: PropTypes.func,
  error: PropTypes.bool,
  helperText: PropTypes.string,
  value: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    pendingEntranceId: PropTypes.number,
    name: PropTypes.string
  })
};

export default CaveAutoCompleteSearch;
