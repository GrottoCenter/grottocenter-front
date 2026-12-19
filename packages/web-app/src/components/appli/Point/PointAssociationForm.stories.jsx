import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { action } from 'storybook/actions';
import PointAssociationForm from './PointAssociationForm';

const Example = ({ target, onSubmit, isPending }) => {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <PointAssociationForm
        target={target}
        onSubmit={onSubmit}
        isPending={isPending}
      />
    </QueryClientProvider>
  );
};

Example.propTypes = PointAssociationForm.propTypes;

const meta = {
  title: 'Point/PointAssociationForm',
  component: PointAssociationForm,
  render: args => (
    <Example
      target={args.target}
      onSubmit={args.onSubmit}
      isPending={args.isPending}
    />
  ),
  args: { onSubmit: action('associate point'), isPending: false }
};

export default meta;
export const Document = {
  args: { target: { type: 'document', name: 'Survey', id: 21 } }
};
export const Entrance = {
  args: { target: { type: 'entrance', name: 'North entrance', id: 42 } }
};
export const Network = {
  args: { target: { type: 'network', name: 'Test network', id: 11 } }
};
