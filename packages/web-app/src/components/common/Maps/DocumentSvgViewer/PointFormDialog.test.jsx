import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import * as apiClient from '@/api/client';
import { renderWithProviders } from '@/test/renderWithProviders';
import PointFormDialog from './PointFormDialog';

const messages = {
  Cancel: 'Cancel',
  Create: 'Create',
  Documents: 'Documents',
  Name: 'Name',
  close: 'Close',
  'New point': 'New point',
  'No result.': 'No result.',
  'Type at least {nbOfChars} character(s)':
    'Type at least {nbOfChars} character(s)'
};

afterEach(() => {
  vi.restoreAllMocks();
});

it('creates a point with a document selected from search', async () => {
  vi.spyOn(apiClient, 'apiPost').mockResolvedValue({
    results: [{ _type: 'documents', id: 42, title: 'Cave survey' }]
  });
  const onSubmit = vi.fn();
  const user = userEvent.setup();

  renderWithProviders(
    <PointFormDialog open onClose={vi.fn()} onSubmit={onSubmit} />,
    { messages }
  );

  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Gallery');
  await user.type(
    screen.getByRole('combobox', { name: 'Documents' }),
    'survey'
  );
  await user.click(await screen.findByRole('option', { name: /Cave survey/ }));
  await user.click(screen.getByRole('button', { name: 'Create' }));

  expect(onSubmit).toHaveBeenCalledWith({
    label: 'Gallery',
    documents: [{ documentId: 42, label: 'Cave survey' }]
  });
});
