import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Divider, LinearProgress, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import { useIntl } from 'react-intl';
import { SEARCH_PAGE_SIZE_OPTIONS } from '@/utils/advancedSearchConfig';

import entitiesConfig from './entitiesConfig';
import DesktopEntityTable from './DesktopEntityTable';
import ExportFormatDropdown from './ExportFormatDropdown';
import MobileEntityList from './MobileEntityList';
import MobileToolbar from './MobileToolbar';
import ToolbarActionButton from './ToolbarActionButton';
import {
  SORT_FIELD_MAP,
  applyColumnOrder,
  applyColumnVisibility,
  getStoredRowsPerPage,
  readPreference,
  renderCell,
  writePreference
} from './tableUtils';

const initColumns = (
  entityConfig,
  entityType,
  compact,
  entityColumnsModifier
) => {
  let columns;
  if (compact) {
    columns = entityConfig.columns.map(col => ({
      ...col,
      visible: col.field === 'name' || !!col.isEntityId
    }));
  } else {
    const orderedColumns = applyColumnOrder(
      entityConfig.columns,
      readPreference(`entityTable_${entityType}_columnOrder`)
    );
    const storageKey = `entityTable_${entityType}_columns`;
    const stored = readPreference(storageKey);
    columns = stored
      ? applyColumnVisibility(orderedColumns, stored)
      : orderedColumns;
  }
  if (entityColumnsModifier) {
    columns = entityColumnsModifier(columns);
  }
  const identity =
    columns.find(col => col.isTitle) ??
    columns.find(col => ['name', 'title', 'nickname'].includes(col.field));
  return columns.map(col =>
    col === identity ? { ...col, visible: true, isTitle: true } : col
  );
};

const MAX_EXPORT_ROWS = 10000;

const EntityTable = ({
  entityType,
  entityColumnsModifier,
  isLoading = true,
  isOffline = false,
  onSelected,
  renderSelection,
  selectedIds,
  pageRows,
  loadedCardRows,
  nbTotalRows,
  onRowClick,
  pageSizeOptions = SEARCH_PAGE_SIZE_OPTIONS,
  onPageChange,
  onSortChange,
  onExport,
  isNewQuery = false,
  shouldHideFooter = false,
  compact = false,
  searchParams,
  viewMode: controlledViewMode,
  onViewModeChange
}) => {
  const { formatMessage } = useIntl();
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down('md'));
  const entityConfig = entitiesConfig[entityType ?? 'placeholder'];

  const [entityColumns, setEntityColumns] = useState(() =>
    initColumns(entityConfig, entityType, compact, entityColumnsModifier)
  );

  const [internalTableState, setTableState] = useState(() => ({
    page: 0,
    rowsPerPage: getStoredRowsPerPage(pageSizeOptions),
    order: '',
    orderBy: ''
  }));
  const [internalViewMode, setViewMode] = useState(
    isNarrow ? 'cards' : 'table'
  );
  const viewMode = controlledViewMode ?? internalViewMode;
  const [internalSelectedIds, setSelectedIds] = useState([]);
  const effectiveSelectedIds = selectedIds ?? internalSelectedIds;
  const handleSelected = ids => {
    if (selectedIds === undefined) setSelectedIds(ids);
    onSelected?.(ids);
  };
  const toggleViewMode = () => {
    const next = viewMode === 'cards' ? 'table' : 'cards';
    setViewMode(next);
    onViewModeChange?.(next);
  };
  let tableState = internalTableState;
  if (searchParams) {
    const [apiField, direction] = (searchParams.sort ?? '').split(':');
    const orderBy =
      Object.entries(SORT_FIELD_MAP[entityType] ?? {}).find(
        ([, field]) => field === apiField
      )?.[0] ?? '';
    tableState = {
      page: (searchParams.page ?? 1) - 1,
      rowsPerPage: searchParams.size ?? internalTableState.rowsPerPage,
      order: orderBy ? direction : '',
      orderBy
    };
  }
  const {
    page,
    rowsPerPage,
    order: mobileOrder,
    orderBy: mobileOrderBy
  } = tableState;

  useEffect(() => {
    if (!searchParams && onPageChange && rowsPerPage !== pageSizeOptions[0]) {
      onPageChange(0, rowsPerPage);
    }
    // Synchronize the stored size only on mount; user-driven pagination must
    // not trigger another callback that resets the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageChange = (nextPage, size = rowsPerPage) => {
    setTableState(prev => ({ ...prev, page: nextPage, rowsPerPage: size }));
    writePreference('entityTable_rowsPerPage', size);
    onPageChange?.(nextPage, size);
  };
  const handleSortChange = sort => {
    const [apiField, direction] = sort.split(':');
    const orderBy =
      Object.entries(SORT_FIELD_MAP[entityType] ?? {}).find(
        ([, field]) => field === apiField
      )?.[0] ?? '';
    setTableState(prev => ({
      ...prev,
      page: 0,
      order: orderBy ? direction : '',
      orderBy
    }));
    onSortChange?.(sort);
  };

  useEffect(() => {
    setEntityColumns(
      initColumns(entityConfig, entityType, compact, entityColumnsModifier)
    );
    // Column modifiers initialize preferences; changing their identity must not
    // reset a user's visibility or order choices on every parent render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, compact]);

  useEffect(() => {
    if (!isNewQuery) return;
    setTableState(prev => ({ ...prev, page: 0, order: '', orderBy: '' }));
    setSelectedIds([]);
  }, [isNewQuery]);

  const visibleColumns = useMemo(
    () => entityColumns.filter(e => e.visible),
    [entityColumns]
  );

  if (!pageRows) return null;

  if (viewMode === 'cards') {
    const sortableColumns = entityColumns.filter(
      c => c.sortable && SORT_FIELD_MAP[entityType]?.[c.field]
    );

    const handleMobileSortFieldChange = e => {
      if (isOffline) return;
      const field = e.target.value;
      if (!field) {
        handleSortChange('');
        return;
      }
      const apiField = SORT_FIELD_MAP[entityType]?.[field];
      if (!apiField) return;
      handleSortChange(`${apiField}:asc`);
    };

    const handleMobileSortDirToggle = () => {
      if (isOffline) return;
      if (!mobileOrderBy) return;
      const apiField =
        SORT_FIELD_MAP[entityType]?.[mobileOrderBy] ?? mobileOrderBy;
      const newOrder = mobileOrder === 'asc' ? 'desc' : 'asc';
      handleSortChange(`${apiField}:${newOrder}`);
    };

    const exportDisabled =
      isOffline || (nbTotalRows != null && nbTotalRows > MAX_EXPORT_ROWS);
    const exportDisabledReason = isOffline
      ? formatMessage({ id: 'offlineActionUnavailable' })
      : null;
    const exportCols = visibleColumns.map(c => c.apiField || c.field);
    const exportLabels = visibleColumns.map(c => c.label);
    let exportSlot;
    if (onExport) {
      if (entityType === 'entrances') {
        exportSlot = (
          <ExportFormatDropdown
            disabled={exportDisabled}
            disabledReason={exportDisabledReason}
            onExport={format => onExport(exportCols, exportLabels, format)}
            iconOnly
          />
        );
      } else {
        exportSlot = (
          <ToolbarActionButton
            icon={FileDownloadIcon}
            tooltip={
              exportDisabledReason ??
              formatMessage({
                id: exportDisabled
                  ? 'Export unavailable above 10000 results'
                  : 'Export'
              })
            }
            disabled={exportDisabled}
            onClick={() => onExport(exportCols, exportLabels)}
          />
        );
      }
    }

    return (
      <Box sx={{ width: '100%' }}>
        {!shouldHideFooter && (
          <>
            {nbTotalRows != null && (
              <Typography variant="body2" aria-live="polite" sx={{ pt: 1 }}>
                {formatMessage({ id: 'results_count' }, { count: nbTotalRows })}
              </Typography>
            )}
            <MobileToolbar
              sortableColumns={onSortChange ? sortableColumns : []}
              isSortDisabled={isOffline}
              order={mobileOrder}
              orderBy={mobileOrderBy}
              onSortFieldChange={handleMobileSortFieldChange}
              onSortDirToggle={handleMobileSortDirToggle}
              compact={compact}
              entityColumns={entityColumns}
              setEntityColumns={setEntityColumns}
              entityType={entityType}
              onViewToggle={toggleViewMode}
              viewMode={viewMode}
              exportSlot={exportSlot}
            />
            <Divider />
          </>
        )}
        {isLoading && <LinearProgress color="secondary" />}
        <Box inert={isLoading}>
          <MobileEntityList
            rows={pageRows}
            loadedRows={loadedCardRows}
            columns={visibleColumns}
            totalRows={nbTotalRows}
            isLoading={isLoading}
            isPaginationDisabled={isOffline}
            isNewQuery={isNewQuery}
            onPageChange={onPageChange ? handlePageChange : null}
            key={JSON.stringify([
              entityType,
              mobileOrderBy,
              mobileOrder,
              rowsPerPage,
              searchParams?.query,
              searchParams?.filter,
              searchParams?.matchAllFields
            ])}
            currentPage={page}
            rowsPerPage={rowsPerPage}
            link={entityConfig.link}
            icon={entityConfig.icon}
            renderCellFn={renderCell}
            onSelected={onSelected ? handleSelected : undefined}
            renderSelection={renderSelection}
            selectedIds={effectiveSelectedIds}
            onRowClick={onRowClick}
          />
        </Box>
      </Box>
    );
  }

  return (
    <DesktopEntityTable
      entityType={entityType}
      entityColumns={entityColumns}
      setEntityColumns={setEntityColumns}
      isLoading={isLoading}
      isOffline={isOffline}
      onSelected={onSelected ? handleSelected : undefined}
      renderSelection={renderSelection}
      selectedIds={effectiveSelectedIds}
      pageRows={pageRows}
      nbTotalRows={nbTotalRows}
      onRowClick={onRowClick}
      pageSizeOptions={pageSizeOptions}
      tableState={tableState}
      onPageChange={onPageChange ? handlePageChange : null}
      onSortChange={onSortChange ? handleSortChange : null}
      onExport={onExport}
      isNewQuery={isNewQuery}
      shouldHideFooter={shouldHideFooter}
      compact={compact}
      onViewToggle={toggleViewMode}
      viewMode={viewMode}
    />
  );
};

EntityTable.propTypes = {
  entityType: PropTypes.string,
  // Pure modifier: must return the columns array without mutating its input.
  entityColumnsModifier: PropTypes.func,
  isLoading: PropTypes.bool,
  isOffline: PropTypes.bool,
  onSelected: PropTypes.func,
  // Single-result action in the same position as multi-select checkboxes.
  renderSelection: PropTypes.func,
  selectedIds: PropTypes.arrayOf(
    PropTypes.oneOfType([PropTypes.number, PropTypes.string])
  ),
  pageRows: PropTypes.arrayOf(PropTypes.shape({})),
  loadedCardRows: PropTypes.arrayOf(PropTypes.shape({})),
  nbTotalRows: PropTypes.number,
  onRowClick: PropTypes.func,
  pageSizeOptions: PropTypes.arrayOf(PropTypes.number),
  onPageChange: PropTypes.func,
  onSortChange: PropTypes.func,
  onExport: PropTypes.func,
  isNewQuery: PropTypes.bool,
  shouldHideFooter: PropTypes.bool,
  compact: PropTypes.bool,
  searchParams: PropTypes.shape({
    page: PropTypes.number,
    size: PropTypes.number,
    sort: PropTypes.string,
    query: PropTypes.string,
    filter: PropTypes.shape({}),
    matchAllFields: PropTypes.bool
  }),
  viewMode: PropTypes.oneOf(['table', 'cards']),
  onViewModeChange: PropTypes.func
};

export default EntityTable;
