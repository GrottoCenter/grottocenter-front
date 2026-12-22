import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Divider } from '@mui/material';
import { useIntl } from 'react-intl';
import countryList from 'react-select-country-list';

import {
  ActiveFilterChips,
  SearchActionButtons,
  SearchBooleanToggle,
  SearchFieldset,
  SearchFilterAccordion,
  SearchForm,
  SearchSelect,
  SearchText,
  countActiveFilters
} from '@/components/appli/AdvancedSearch/SearchElements';
import CaveAutoCompleteSearch from '@/components/common/AutoCompleteSearch/CaveAutoCompleteSearch';
import SearchInput from '@/components/common/SearchInput';
import getLocalizedCountryName from '@/helpers/countryName';
import { useOnlineStatus, usePoints } from '@/hooks';
import useSearchFilter from '@/hooks/useSearchFilter';
import { targetParams } from './association';
import PointsTable, { usePointsPagination } from './PointsTable';

const COUNTRY_CODES = countryList().getData();
const LOCATION_LABELS = { region: 'Region', county: 'County', city: 'City' };
const FILTER_LABELS = {
  association: 'Entrance or network',
  country: 'Country',
  ...LOCATION_LABELS,
  underground: 'points.underground'
};
const INITIAL_FILTERS = {
  association: null,
  country: '',
  region: '',
  county: '',
  city: '',
  underground: null
};

const PointsSearch = ({ onSelect, onlyDetached = false }) => {
  const { formatMessage, locale } = useIntl();
  const isOnline = useOnlineStatus();
  const [search, setSearch] = useState('');
  const [advancedExpanded, setAdvancedExpanded] = useState(false);
  const { filterState, updateFilter, handleRemoveFilter, resetFilter } =
    useSearchFilter(INITIAL_FILTERS);
  const hasUnresolvedTarget = Boolean(
    filterState.association?.pendingEntranceId
  );
  const showAdvancedFilters = useCallback(() => setAdvancedExpanded(true), []);
  const countryOptions = useMemo(() => {
    const collator = new Intl.Collator(locale);
    return COUNTRY_CODES.map(({ value, label }) => [
      value,
      getLocalizedCountryName(value, locale, label)
    ])
      .sort((a, b) => collator.compare(a[1], b[1]))
      .map(([value, name]) => [value, <span>{name}</span>]);
  }, [locale]);

  const [criteria, setCriteria] = useState({
    ...INITIAL_FILTERS,
    underground: undefined,
    query: ''
  });
  const { pagination, onPageChange, resetPage } = usePointsPagination();
  const [isNewQuery, setIsNewQuery] = useState(false);
  const pointsQuery = usePoints({ ...criteria, ...pagination });
  const filterCount = countActiveFilters(filterState);
  const hasActiveFilters = filterCount > 0 || search.trim() !== '';

  useEffect(() => {
    if (isNewQuery && !pointsQuery.isFetching) setIsNewQuery(false);
  }, [pointsQuery.isFetching, isNewQuery]);

  const applySearch = (query, filters) => {
    setCriteria({
      ...targetParams(filters.association),
      ...filters,
      underground: filters.underground ?? undefined,
      query: query.trim()
    });
    resetPage();
    setIsNewQuery(true);
  };

  const submitSearch = () => {
    if (isOnline && !hasUnresolvedTarget) applySearch(search, filterState);
  };

  const clearAll = () => {
    setSearch('');
    resetFilter();
    setAdvancedExpanded(false);
    applySearch('', INITIAL_FILTERS);
  };

  return (
    <>
      <SearchForm onSubmit={submitSearch}>
        <Box data-testid="points-search" sx={{ width: '100%' }}>
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={formatMessage({ id: 'Name' })}
          />
        </Box>
        <SearchFilterAccordion
          filterCount={filterCount}
          expanded={advancedExpanded}
          onExpandedChange={setAdvancedExpanded}>
          <CaveAutoCompleteSearch
            pointTarget
            value={filterState.association}
            onSelection={value => updateFilter('association', value)}
            onTargetUnavailable={showAdvancedFilters}
          />
          <SearchFieldset title="Localization">
            <SearchSelect
              label="Country"
              optionDescription="All"
              options={countryOptions}
              value={filterState.country}
              onChange={value => updateFilter('country', value)}
              sx={{ m: 0, flex: 1, minWidth: 150, maxWidth: 300 }}
            />
            {Object.entries(LOCATION_LABELS).map(([field, label]) => (
              <SearchText
                key={field}
                label={label}
                value={filterState[field]}
                onChange={value => updateFilter(field, value)}
              />
            ))}
          </SearchFieldset>
          <SearchBooleanToggle
            label="points.underground"
            allLabel="All"
            value={filterState.underground}
            onChange={value =>
              updateFilter('underground', value === '' ? null : value)
            }
            isInline
            sx={{ mx: 0, flexWrap: 'wrap', rowGap: 0.5 }}
          />
        </SearchFilterAccordion>
        {hasActiveFilters && (
          <ActiveFilterChips
            filterState={filterState}
            query={search.trim()}
            queryLabel="Name"
            onRemoveFilter={handleRemoveFilter}
            onClearQuery={() => setSearch('')}
            onClearAll={clearAll}
            labelMap={FILTER_LABELS}
            valueLabels={{
              association:
                filterState.association?.name ?? filterState.association?.id,
              country: getLocalizedCountryName(filterState.country, locale)
            }}
          />
        )}
        <SearchActionButtons disabled={hasUnresolvedTarget} />
      </SearchForm>
      <Divider sx={{ my: 1 }} />
      <PointsTable
        query={pointsQuery}
        pagination={pagination}
        onPageChange={onPageChange}
        isNewQuery={isNewQuery}
        onSelect={onSelect}
        onlyDetached={onlyDetached}
      />
    </>
  );
};

PointsSearch.propTypes = {
  onSelect: PropTypes.func,
  onlyDetached: PropTypes.bool
};

export default PointsSearch;
