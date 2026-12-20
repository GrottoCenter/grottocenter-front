import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { action } from 'storybook/actions';
import PointsSearch from './PointsSearch';

const Example = ({ onSelect }) => {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <PointsSearch onSelect={onSelect} />
    </QueryClientProvider>
  );
};

Example.propTypes = PointsSearch.propTypes;

const meta = {
  title: 'Point/PointsSearch',
  component: PointsSearch,
  render: args => <Example onSelect={args.onSelect} />
};

export default meta;
export const Catalogue = {};
export const DocumentAssociation = {
  args: { onSelect: action('select point') }
};
