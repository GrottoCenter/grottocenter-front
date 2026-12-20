import { useState } from 'react';
import PropTypes from 'prop-types';
import { Button, Typography } from '@mui/material';
import { useIntl } from 'react-intl';

import EntityTable, {
  getStoredRowsPerPage
} from '@/components/common/EntityTable';
import FetchErrorState from '@/components/common/FetchErrorState';
import { useOnlineStatus } from '@/hooks';
import { isDetachedPoint } from '@/utils/points';
import pointType from '@/types/point.type';

const PAGE_SIZE_OPTIONS = [20, 50, 100];

const SelectPointButton = ({ point, onSelect, onlyDetached }) => {
  const { formatMessage } = useIntl();
  if (onlyDetached && !isDetachedPoint(point)) {
    return (
      <Typography variant="body2" color="text.secondary">
        {formatMessage({ id: 'points.alreadyLinked' })}
      </Typography>
    );
  }
  const label = formatMessage({ id: 'Select' });
  return (
    <Button
      size="small"
      variant="outlined"
      aria-label={`${label} ${point.label} #${point.id}`}
      onClick={() => onSelect(point)}
      sx={{ flexShrink: 0 }}>
      {label}
    </Button>
  );
};

SelectPointButton.propTypes = {
  point: pointType.isRequired,
  onlyDetached: PropTypes.bool.isRequired,
  onSelect: PropTypes.func.isRequired
};

export const usePointsPagination = () => {
  const [pagination, setPagination] = useState(() => ({
    page: 1,
    size: getStoredRowsPerPage(PAGE_SIZE_OPTIONS)
  }));

  return {
    pagination,
    onPageChange: (page, size) => setPagination({ page: page + 1, size }),
    resetPage: () => setPagination(previous => ({ ...previous, page: 1 }))
  };
};

const PointsTable = ({
  query,
  pagination,
  onPageChange,
  onSelect,
  onlyDetached = false,
  isAssociated = false,
  isNewQuery = false
}) => {
  const isOnline = useOnlineStatus();
  const { data, error, isFetching, isPaused, refetch } = query;
  const hasError = Boolean(error) || isPaused;
  // Keep the table mounted during retries. On mobile a failed "Load more"
  // must not consume the pending append or clear the previous cards.
  const isUnavailable = hasError && !data;
  const renderSelection = point =>
    !point.isDeleted && (
      <SelectPointButton
        point={point}
        onSelect={onSelect}
        onlyDetached={onlyDetached}
      />
    );

  return (
    <>
      {hasError && (
        <FetchErrorState
          error={error}
          isPaused={isPaused}
          messageId="points.fetchError"
          onRetry={refetch}
        />
      )}
      <div hidden={isUnavailable}>
        <EntityTable
          entityType={isAssociated ? 'associatedPoints' : 'points'}
          renderSelection={onSelect ? renderSelection : undefined}
          searchParams={pagination}
          pageRows={data?.points ?? []}
          nbTotalRows={data?.total}
          isOffline={!isOnline || isPaused}
          isLoading={isFetching || isUnavailable}
          isNewQuery={isNewQuery}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageChange={onPageChange}
        />
      </div>
    </>
  );
};

PointsTable.propTypes = {
  query: PropTypes.shape({
    data: PropTypes.shape({
      points: PropTypes.arrayOf(pointType).isRequired,
      total: PropTypes.number.isRequired
    }),
    error: PropTypes.oneOfType([PropTypes.object, PropTypes.string]),
    isFetching: PropTypes.bool.isRequired,
    isPaused: PropTypes.bool.isRequired,
    refetch: PropTypes.func.isRequired
  }).isRequired,
  pagination: PropTypes.shape({
    page: PropTypes.number.isRequired,
    size: PropTypes.number.isRequired
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
  onSelect: PropTypes.func,
  onlyDetached: PropTypes.bool,
  isAssociated: PropTypes.bool,
  isNewQuery: PropTypes.bool
};

export default PointsTable;
