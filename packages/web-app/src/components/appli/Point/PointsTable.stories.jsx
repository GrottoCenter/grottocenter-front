import { action } from 'storybook/actions';
import PointsTable from './PointsTable';

const query = {
  data: {
    points: [
      { id: 1, label: 'Spring', underground: false },
      { id: 2, label: 'Station A', underground: true }
    ],
    total: 2
  },
  isFetching: false,
  isPaused: false,
  refetch: action('retry')
};

const meta = {
  title: 'Point/PointsTable',
  component: PointsTable,
  args: {
    query,
    pagination: { page: 1, size: 20 },
    onPageChange: action('change page')
  }
};

export default meta;
export const Catalogue = {};
export const Selectable = { args: { onSelect: action('select point') } };
export const Associated = { args: { isAssociated: true } };
export const ErrorState = {
  args: { query: { ...query, data: undefined, error: { status: 500 } } }
};
