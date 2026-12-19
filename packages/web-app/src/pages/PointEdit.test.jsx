import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiGet } from '@/api/client';
import { pointKeys } from '@/api/queryKeys';
import {
  renderWithProviders,
  createTestQueryClient
} from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import PointEdit from './PointEdit';

vi.mock('@/api/client', async importOriginal => ({
  ...(await importOriginal()),
  apiGet: vi.fn()
}));
vi.mock('@/components/common/Layouts/Fixed/FixedContent', () => ({
  default: ({ content }) => content
}));

const renderCreation = (search = '') =>
  renderWithProviders(
    <MemoryRouter initialEntries={[`/ui/entity/add/point${search}`]}>
      <PointEdit isNew />
    </MemoryRouter>,
    { messages }
  );

it('keeps the location editable when creating from the points catalogue', () => {
  renderCreation();
  expect(
    screen.getByRole('combobox', { name: 'Entrance or network' })
  ).toBeEnabled();
});

it('does not silently create an unlinked point if the cave fails to load', async () => {
  apiGet.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({
    id: 11,
    entrances: [{ id: 101, name: 'First entrance' }]
  });
  renderCreation('?caveId=11');
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.queryByTestId('point-form')).not.toBeInTheDocument();
  fireEvent.click(retry);
  expect(await screen.findByDisplayValue('First entrance')).toBeDisabled();
});

it('rejects a deleted cave even when it still has an entrance', async () => {
  apiGet.mockResolvedValueOnce({
    id: 11,
    isDeleted: true,
    entrances: [{ id: 101, name: 'First entrance' }]
  });
  renderCreation('?caveId=11');
  expect(await screen.findByTestId('fetch-error-state')).toBeInTheDocument();
  expect(screen.queryByTestId('point-form')).not.toBeInTheDocument();
});

it('keeps unsaved point edits across a failed refresh and retry', async () => {
  const queryClient = createTestQueryClient();
  const key = pointKeys.detail(7);
  const point = { id: 7, label: 'Old name', underground: true };
  queryClient.setQueryData(key, point);
  apiGet
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValueOnce(point);
  renderWithProviders(
    <MemoryRouter initialEntries={['/ui/points/7/edit']}>
      <Routes>
        <Route path="/ui/points/:pointId/edit" element={<PointEdit />} />
      </Routes>
    </MemoryRouter>,
    { queryClient, messages }
  );
  const input = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(input, { target: { value: 'Draft name' } });
  await act(async () => queryClient.invalidateQueries({ queryKey: key }));
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
    'Draft name'
  );
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.queryByTestId('fetch-error-state')).not.toBeInTheDocument()
  );
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue(
    'Draft name'
  );
});
