import { useState } from 'react';
import {
  MutationCache,
  QueryClient,
  QueryClientProvider
} from '@tanstack/react-query';
import AuthorsSelect from './index';

const Example = ({ authors, organizations, errorMessage }) => {
  const [people, setPeople] = useState(authors);
  const [groups, setGroups] = useState(organizations);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false } },
        // Let users explore the dialog without creating records from Storybook.
        mutationCache: new MutationCache({
          onMutate: () => {
            throw new Error('Storybook preview');
          }
        })
      })
  );
  return (
    <QueryClientProvider client={client}>
      <AuthorsSelect
        authors={people}
        organizations={groups}
        allowUnknown={groups !== undefined}
        required
        errorMessage={
          !people.length && !groups?.length ? errorMessage : undefined
        }
        onChange={(persons, selectedOrganizations) => {
          setPeople(persons);
          if (groups !== undefined) setGroups(selectedOrganizations);
        }}
      />
    </QueryClientProvider>
  );
};
Example.propTypes = {
  authors: AuthorsSelect.propTypes.authors,
  organizations: AuthorsSelect.propTypes.organizations,
  errorMessage: AuthorsSelect.propTypes.errorMessage
};

const meta = {
  title: 'Forms/AuthorsSelect',
  component: AuthorsSelect,
  render: args => (
    <Example
      authors={args.authors}
      organizations={args.organizations}
      errorMessage={args.errorMessage}
    />
  ),
  args: { authors: [{ id: 42, nickname: 'Jane Doe', type: 'AUTHOR' }] }
};
export default meta;
export const Observation = {};
export const Document = {
  args: { organizations: [{ id: 18, name: 'Example organization' }] }
};
export const Required = {
  args: { authors: [], errorMessage: 'Select at least one author.' }
};
