import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { DEFAULT_PERSON_TYPE } from '@/utils/personTypes';
import EntityTypeFilter from './EntityTypeFilter';

import { startAdvancedSearch, resetAdvancedSearch } from '../../../hooks';
import {
  ActiveFilterChips,
  SearchForm,
  SearchActionButtons,
  SearchFieldset
} from './SearchElements';
import SearchInput from '../../common/SearchInput';
import { ADVANCED_SEARCH_TYPES } from '../../../conf/config';
import { getStoredRowsPerPage } from '../../common/EntityTable';

const TYPE_OPTIONS = [
  { value: null, labelId: 'All' },
  { value: 'CAVER', labelId: 'Cavers' },
  { value: 'AUTHOR', labelId: 'Authors' }
];

const PersonSearch = ({ initialType = DEFAULT_PERSON_TYPE, initialSearch }) => {
  const { formatMessage } = useIntl();
  const [query, setQuery] = useState(initialSearch?.query ?? '');
  const [personType, setPersonType] = useState(
    initialSearch ? (initialSearch.filter?.type ?? null) : initialType
  );

  const startAdvancedsearch = (overrideQuery, overrideType) => {
    const type = overrideType !== undefined ? overrideType : personType;
    startAdvancedSearch({
      entity: ADVANCED_SEARCH_TYPES.PERSONS,
      query: overrideQuery !== undefined ? overrideQuery : query,
      filter: type ? { type } : {},
      size: getStoredRowsPerPage()
    });
  };

  const handleTypeChange = value => {
    setPersonType(value);
    startAdvancedsearch(undefined, value);
  };

  const hasClearableFilters =
    query !== '' || personType !== DEFAULT_PERSON_TYPE;

  const handleClearAll = () => {
    setQuery('');
    setPersonType(DEFAULT_PERSON_TYPE);
    resetAdvancedSearch();
    startAdvancedsearch('', DEFAULT_PERSON_TYPE);
  };

  return (
    <SearchForm onSubmit={() => startAdvancedsearch()}>
      <SearchInput
        onChange={e => setQuery(e)}
        value={query}
        placeholder={formatMessage({ id: 'Search for a person...' })}
      />
      <SearchFieldset title="Type">
        <EntityTypeFilter
          options={TYPE_OPTIONS}
          value={personType}
          onChange={handleTypeChange}
        />
      </SearchFieldset>
      <ActiveFilterChips
        query={query}
        queryLabel="Person"
        onClearQuery={() => setQuery('')}
        onClearAll={hasClearableFilters ? handleClearAll : undefined}
      />
      <SearchActionButtons />
    </SearchForm>
  );
};

PersonSearch.propTypes = {
  initialType: PropTypes.oneOf(['CAVER', 'AUTHOR']),
  initialSearch: PropTypes.shape({
    query: PropTypes.string,
    filter: PropTypes.shape({ type: PropTypes.string })
  })
};

export default PersonSearch;
