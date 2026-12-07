import { useEffect, useMemo, useState } from 'react';
import { Box, Divider, MenuItem, TextField } from '@mui/material';
import { useIntl } from 'react-intl';

import CustomIcon from '@/components/common/CustomIcon';
import EntityTable from '@/components/common/EntityTable';
import FetchErrorState from '@/components/common/FetchErrorState';
import Layout from '@/components/common/Layouts/Fixed/FixedContent';
import NewEntityButton from '@/components/common/NewEntityButton';
import SearchInput from '@/components/common/SearchInput';
import { useDebounce, usePoints } from '@/hooks';
import { EntityIcon } from '@/pages/EntityCreation/entityConfig';

const PAGE_SIZE_OPTIONS = [20, 50, 100];

const Points = () => {
  const { formatMessage } = useIntl();
  const [search, setSearch] = useState('');
  const [underground, setUnderground] = useState('');
  const [administrativeFilters, setAdministrativeFilters] = useState({
    country: '',
    region: '',
    county: '',
    city: ''
  });
  const [pagination, setPagination] = useState({ page: 1, size: 20 });
  const [isNewQuery, setIsNewQuery] = useState(false);
  const debouncedSearch = useDebounce(search.trim(), 300);
  const debouncedAdministrativeFilters = useDebounce(
    administrativeFilters,
    300
  );
  const criteria = useMemo(
    () => ({
      query: debouncedSearch,
      underground: underground === '' ? undefined : underground,
      ...debouncedAdministrativeFilters,
      country:
        debouncedAdministrativeFilters.country.length === 2
          ? debouncedAdministrativeFilters.country
          : undefined,
      ...pagination
    }),
    [debouncedAdministrativeFilters, debouncedSearch, pagination, underground]
  );
  const { data, error, isFetching, isPaused, refetch } = usePoints(criteria);
  const points = data?.points ?? [];

  useEffect(() => {
    if (isNewQuery && !isFetching) setIsNewQuery(false);
  }, [isFetching, isNewQuery]);

  const resetPagination = () => {
    setPagination(previous => ({ ...previous, page: 1 }));
    setIsNewQuery(true);
  };

  const updateFilter = (field, value) => {
    setAdministrativeFilters(previous => ({ ...previous, [field]: value }));
    resetPagination();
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
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, my: 1 }}>
            <Box data-testid="points-search" sx={{ width: '100%' }}>
              <SearchInput
                value={search}
                onChange={value => {
                  setSearch(value);
                  resetPagination();
                }}
              />
            </Box>
            <TextField
              select
              size="small"
              label={formatMessage({ id: 'Type' })}
              data-testid="points-underground-filter"
              value={underground}
              onChange={event => {
                setUnderground(event.target.value);
                resetPagination();
              }}
              sx={{ minWidth: 180 }}>
              <MenuItem value="">{formatMessage({ id: 'All' })}</MenuItem>
              <MenuItem value="false">
                {formatMessage({ id: 'points.surface' })}
              </MenuItem>
              <MenuItem value="true">
                {formatMessage({ id: 'points.underground' })}
              </MenuItem>
              <MenuItem value="null">
                {formatMessage({ id: 'points.unclassified' })}
              </MenuItem>
            </TextField>
            {Object.entries(administrativeFilters).map(([field, value]) => (
              <TextField
                key={field}
                size="small"
                label={formatMessage({
                  id:
                    field === 'country'
                      ? 'Country code'
                      : field[0].toUpperCase() + field.slice(1)
                })}
                value={value}
                onChange={event =>
                  updateFilter(
                    field,
                    field === 'country'
                      ? event.target.value.toUpperCase()
                      : event.target.value
                  )
                }
                slotProps={
                  field === 'country'
                    ? { htmlInput: { maxLength: 2 } }
                    : undefined
                }
              />
            ))}
          </Box>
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
