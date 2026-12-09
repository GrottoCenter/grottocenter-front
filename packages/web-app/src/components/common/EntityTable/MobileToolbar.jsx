import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  Box,
  Button,
  Divider,
  ListItemIcon,
  Menu,
  MenuItem,
  Toolbar
} from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import CloseIcon from '@mui/icons-material/Close';
import SwapVertIcon from '@mui/icons-material/SwapVert';
import TableChartIcon from '@mui/icons-material/TableChart';
import ViewListIcon from '@mui/icons-material/ViewList';
import ToolbarActionButton from './ToolbarActionButton';
import VisibleColumnsMenu from './VisibleColumnsMenu';
import Translate from '../Translate';

const SortMenu = ({
  sortableColumns,
  disabled = false,
  order,
  orderBy,
  onSortFieldChange,
  onSortDirToggle
}) => {
  const { formatMessage } = useIntl();
  const [anchorEl, setAnchorEl] = useState(null);

  const activeCol = sortableColumns.find(c => c.field === orderBy);
  const label = activeCol
    ? formatMessage({ id: activeCol.label })
    : formatMessage({ id: 'Sort by' });
  let startIcon = <SwapVertIcon fontSize="small" />;
  if (orderBy) {
    startIcon =
      order === 'desc' ? (
        <ArrowDownwardIcon fontSize="small" />
      ) : (
        <ArrowUpwardIcon fontSize="small" />
      );
  }

  return (
    <>
      <Button
        disabled={disabled}
        variant="outlined"
        size="small"
        startIcon={startIcon}
        onClick={e => setAnchorEl(e.currentTarget)}
        color="primary"
        aria-label={
          orderBy
            ? `${label}: ${formatMessage({ id: order === 'asc' ? 'Ascending' : 'Descending' })}`
            : label
        }
        sx={{ flex: 1, minWidth: 0 }}>
        <Box
          component="span"
          sx={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
          {label}
        </Box>
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={!!anchorEl}
        onClose={() => setAnchorEl(null)}>
        {sortableColumns.map(col => (
          <MenuItem
            key={col.field}
            disabled={disabled}
            selected={col.field === orderBy}
            onClick={() => {
              if (col.field === orderBy) {
                onSortDirToggle();
              } else {
                onSortFieldChange({ target: { value: col.field } });
              }
              setAnchorEl(null);
            }}>
            <ListItemIcon>
              {col.field === orderBy &&
                (order === 'desc' ? (
                  <ArrowDownwardIcon fontSize="small" />
                ) : (
                  <ArrowUpwardIcon fontSize="small" />
                ))}
            </ListItemIcon>
            <Translate>{col.label}</Translate>
          </MenuItem>
        ))}
        {orderBy && (
          <>
            <Divider />
            <MenuItem
              disabled={disabled}
              onClick={() => {
                onSortFieldChange({ target: { value: '' } });
                setAnchorEl(null);
              }}>
              <ListItemIcon>
                <CloseIcon fontSize="small" />
              </ListItemIcon>
              <Translate>Clear sort</Translate>
            </MenuItem>
          </>
        )}
      </Menu>
    </>
  );
};

SortMenu.propTypes = {
  sortableColumns: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  disabled: PropTypes.bool,
  order: PropTypes.string.isRequired,
  orderBy: PropTypes.string.isRequired,
  onSortFieldChange: PropTypes.func.isRequired,
  onSortDirToggle: PropTypes.func.isRequired
};

const MobileToolbar = ({
  sortableColumns,
  isSortDisabled = false,
  order,
  orderBy,
  onSortFieldChange,
  onSortDirToggle,
  compact,
  entityColumns,
  setEntityColumns,
  entityType,
  onViewToggle,
  viewMode,
  exportSlot
}) => {
  const { formatMessage } = useIntl();

  return (
    <Toolbar
      disableGutters
      variant="dense"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 48 }}>
      {sortableColumns.length > 0 && (
        <SortMenu
          disabled={isSortDisabled}
          sortableColumns={sortableColumns}
          order={order}
          orderBy={orderBy}
          onSortFieldChange={onSortFieldChange}
          onSortDirToggle={onSortDirToggle}
        />
      )}
      {!compact && (
        <VisibleColumnsMenu
          columns={entityColumns}
          setColumns={setEntityColumns}
          entityType={entityType}
          label="Data"
          menuTitle="Data display"
          sx={{ flex: 1 }}
        />
      )}
      {exportSlot}
      <ToolbarActionButton
        icon={viewMode === 'cards' ? TableChartIcon : ViewListIcon}
        tooltip={formatMessage({
          id: viewMode === 'cards' ? 'Table view' : 'Card view'
        })}
        onClick={onViewToggle}
      />
    </Toolbar>
  );
};

MobileToolbar.propTypes = {
  isSortDisabled: PropTypes.bool,
  sortableColumns: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  order: PropTypes.string.isRequired,
  orderBy: PropTypes.string.isRequired,
  onSortFieldChange: PropTypes.func.isRequired,
  onSortDirToggle: PropTypes.func.isRequired,
  compact: PropTypes.bool.isRequired,
  entityColumns: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  setEntityColumns: PropTypes.func.isRequired,
  entityType: PropTypes.string,
  onViewToggle: PropTypes.func.isRequired,
  viewMode: PropTypes.string.isRequired,
  exportSlot: PropTypes.node
};

export default MobileToolbar;
