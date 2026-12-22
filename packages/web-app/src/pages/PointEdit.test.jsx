import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import {
  createMemoryRouter,
  MemoryRouter,
  Route,
  RouterProvider,
  Routes
} from 'react-router-dom';
import { apiGet } from '@/api/client';
import { pointKeys, referenceKeys } from '@/api/queryKeys';
import {
  renderWithProviders,
  createTestQueryClient
} from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import { hasPreviousAppPage } from '@/utils/installedApp';
import PointEdit from './PointEdit';

vi.mock('@/api/client', async importOriginal => ({
  ...(await importOriginal()),
  apiGet: vi.fn()
}));
vi.mock('@/components/common/Layouts/Fixed/FixedContent', () => ({
  default: ({ content }) => content
}));
vi.mock('@/utils/installedApp', async importOriginal => ({
  ...(await importOriginal()),
  hasPreviousAppPage: vi.fn()
}));

const createPointFormQueryClient = () => {
  const queryClient = createTestQueryClient();
  // Surface forms load the projection list independently of the point.
  queryClient.setQueryData(referenceKeys.projections(), []);
  return queryClient;
};

it.each([
  ['/ui/points/8/edit', 'POP', '/ui/entrances/101'],
  ['/ui/entity/add/point', 'POP', '/ui/entrances/101'],
  ['/ui/points/8/edit', 'REPLACE', '/ui/points/8'],
  ['/ui/entity/add/point', 'REPLACE', '/ui/points']
])('cancels %s with %s to %s', async (path, action, destination) => {
  const hasPrevious = action === 'POP';
  const queryClient = createPointFormQueryClient();
  if (path === '/ui/points/8/edit') {
    queryClient.setQueryData(pointKeys.detail(8), {
      id: 8,
      label: 'Station',
      underground: true
    });
  }
  const router = createMemoryRouter(
    [
      { path: '/ui/points/:pointId/edit', element: <PointEdit /> },
      { path: '/ui/entity/add/point', element: <PointEdit isNew /> },
      { path: '*', element: <div /> }
    ],
    { initialEntries: hasPrevious ? [destination, path] : [path] }
  );
  hasPreviousAppPage.mockReturnValue(hasPrevious);
  renderWithProviders(<RouterProvider router={router} />, {
    queryClient,
    messages
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(router.state.location.pathname).toBe(destination));
  expect(router.state.historyAction).toBe(action);
});

const renderCreation = (search = '') =>
  renderWithProviders(
    <MemoryRouter initialEntries={[`/ui/entity/add/point${search}`]}>
      <PointEdit isNew />
    </MemoryRouter>,
    { messages, queryClient: createPointFormQueryClient() }
  );

it('keeps the location editable when creating from the points catalogue', () => {
  renderCreation();
  expect(
    screen.getByRole('combobox', { name: 'Entrance or network' })
  ).toBeEnabled();
});

it('does not silently create an unlinked point if the cave fails to load', async () => {
  apiGet.mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({
    id: 101,
    name: 'First entrance',
    cave: { id: 11, entrances: [{ id: 101, name: 'First entrance' }] }
  });
  renderCreation('?entranceId=101');
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.queryByTestId('point-form')).not.toBeInTheDocument();
  fireEvent.click(retry);
  expect(await screen.findByDisplayValue('First entrance')).toBeDisabled();
});

it('rejects a deleted cave even when it still has an entrance', async () => {
  apiGet.mockResolvedValueOnce({
    id: 101,
    name: 'First entrance',
    isDeleted: true,
    cave: { id: 11, entrances: [{ id: 101, name: 'First entrance' }] }
  });
  renderCreation('?entranceId=101');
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
