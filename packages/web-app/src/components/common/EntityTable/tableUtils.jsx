import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { SEARCH_PAGE_SIZE_OPTIONS } from '@/utils/advancedSearchConfig';
import BoolIcon from '../BoolIcon';
import entitiesConfig from './entitiesConfig';

// The results toolbar's action cluster is built on ToolbarActionButton, but the
// page-size Select cannot be — so the height they have to agree on lives here
// rather than in either of them. 32px is what a small bordered button already
// measures, so nothing grows to meet it.
export const TOOLBAR_ACTION_HEIGHT = 32;

// Maps display field -> API sort field for sortable columns, per entity type.
export const SORT_FIELD_MAP = Object.fromEntries(
  Object.entries(entitiesConfig)
    .map(([type, config]) => [
      type,
      Object.fromEntries(
        config.columns
          .filter(col => col.sortable)
          .map(col => [col.field, col.sortField ?? col.apiField ?? col.field])
      )
    ])
    .filter(([, map]) => Object.keys(map).length > 0)
);

export const getObjectPath = (obj, path) => {
  const pathParts = path.split('.');
  let out = obj;
  for (let i = 0; i < pathParts.length; i++) {
    if (!out || typeof out !== 'object' || !(pathParts[i] in out)) return null;
    out = out[pathParts[i]];
  }
  return out;
};

const BooleanCell = ({ value }) => {
  const { formatMessage } = useIntl();
  return (
    <BoolIcon
      value={value}
      titleAccess={formatMessage({ id: value ? 'Yes' : 'No' })}
    />
  );
};

BooleanCell.propTypes = {
  value: PropTypes.bool.isRequired
};

export const renderCell = (doc, key, renderFn) => {
  const v = getObjectPath(doc, key);
  if (renderFn) {
    const rendered = renderFn(v, doc);
    return rendered != null ? rendered : '-';
  }
  if (v === true || v === false) return <BooleanCell value={v} />;
  if (typeof v === 'number') return Number.isFinite(v) ? v : '-';
  if (v) return v;
  return '-';
};

export const applyColumnVisibility = (columns, storedVisibility) => {
  try {
    const visibleFields = JSON.parse(storedVisibility);
    if (!Array.isArray(visibleFields)) return columns;
    return columns.map(col => ({
      ...col,
      visible: visibleFields.includes(col.field)
    }));
  } catch {
    return columns;
  }
};

export const applyColumnOrder = (columns, storedOrder) => {
  try {
    const fields = JSON.parse(storedOrder);
    if (!Array.isArray(fields)) return columns;
    const remaining = new Map(columns.map(column => [column.field, column]));
    const ordered = [];
    fields.forEach(field => {
      const column = remaining.get(field);
      if (column) {
        ordered.push(column);
        remaining.delete(field);
      }
    });
    // Ignore removed/duplicate fields and retain columns added after saving.
    return [...ordered, ...remaining.values()];
  } catch {
    return columns;
  }
};

export const readPreference = key => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const writePreference = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Preferences are optional: blocked/full storage must not break controls.
  }
};

export const getStoredRowsPerPage = (
  pageSizeOptions = SEARCH_PAGE_SIZE_OPTIONS
) => {
  const stored = readPreference('entityTable_rowsPerPage');
  if (stored) {
    const value = parseInt(stored, 10);
    if (pageSizeOptions.includes(value)) return value;
  }
  return pageSizeOptions[0];
};
