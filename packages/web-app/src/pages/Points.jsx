import { useEffect, useMemo, useState } from 'react';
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
import CustomIcon from '@/components/common/CustomIcon';
import EntityTable, {
  getStoredRowsPerPage
} from '@/components/common/EntityTable';
import FetchErrorState from '@/components/common/FetchErrorState';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import NewEntityButton from '@/components/common/NewEntityButton';
import SearchInput from '@/components/common/SearchInput';
import getLocalizedCountryName from '@/helpers/countryName';
import { useOnlineStatus, usePoints } from '@/hooks';
import useSearchFilter from '@/hooks/useSearchFilter';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';

const PAGE_SIZE_OPTIONS = [20, 50, 100];
const COUNTRY_CODES = countryList().getData();
const LOCATION_LABELS = { region: 'Region', county: 'County', city: 'City' };
const FILTER_LABELS = {
  country: 'Country',
  ...LOCATION_LABELS,
  underground: 'points.underground'
};
const INITIAL_FILTERS = {
  country: '',
  region: '',
  county: '',
  city: '',
  underground: null
};

const Points = () => {
  const { formatMessage, locale } = useIntl();
  const isOnline = useOnlineStatus();
  const [search, setSearch] = useState('');
  const [advancedExpanded, setAdvancedExpanded] = useState(false);
  const { filterState, updateFilter, handleRemoveFilter, resetFilter } =
    useSearchFilter(INITIAL_FILTERS);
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
  const [pagination, setPagination] = useState(() => ({
    page: 1,
    size: getStoredRowsPerPage(PAGE_SIZE_OPTIONS)
  }));
  const [isNewQuery, setIsNewQuery] = useState(false);
  const { data, error, isFetching, isPaused, refetch } = usePoints({
    ...criteria,
    ...pagination
  });
  const points = data?.points ?? [];
  const filterCount = countActiveFilters(filterState);
  const hasActiveFilters = filterCount > 0 || search.trim() !== '';

  useEffect(() => {
    if (isNewQuery && !isFetching) setIsNewQuery(false);
  }, [isFetching, isNewQuery]);

  const applySearch = (query, filters) => {
    setCriteria({
      ...filters,
      underground: filters.underground ?? undefined,
      query: query.trim()
    });
    setPagination(previous => ({ ...previous, page: 1 }));
    setIsNewQuery(true);
  };

  const submitSearch = () => {
    if (isOnline) applySearch(search, filterState);
  };

  const clearAll = () => {
    setSearch('');
    resetFilter();
    setAdvancedExpanded(false);
    applySearch('', INITIAL_FILTERS);
  };

  return (
    <Layout
      title={formatMessage({ id: 'Points' })}
      icon={<CustomIcon type="point" />}
      action={
        <NewEntityButton
          to="/ui/entity/add/point"
          icon={<EntityIcon iconType="point" size={20} />}
        />
      }
      content={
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
                  country: getLocalizedCountryName(filterState.country, locale)
                }}
              />
            )}
            <SearchActionButtons />
          </SearchForm>
          <Divider sx={{ my: 1 }} />
          {error || isPaused ? (
            <FetchErrorState
              error={error}
              isPaused={isPaused}
              messageId="points.fetchError"
              onRetry={refetch}
            />
          ) : (
            <EntityTable
              entityType="points"
              pageRows={points}
              nbTotalRows={data?.total ?? 0}
              isOffline={!isOnline}
              isLoading={isFetching}
              isNewQuery={isNewQuery}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageChange={(page, size) =>
                setPagination({ page: page + 1, size })
              }
            />
          )}
        </>
      }
    />
  );
};

export default Points;
