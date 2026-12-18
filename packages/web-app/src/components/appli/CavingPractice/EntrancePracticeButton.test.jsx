import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';
import { apiGet, apiPut, apiDelete } from '@/api/client';
import { personKeys, entranceKeys } from '@/api/queryKeys';
import { useUpdateEntrancePractice } from '@/hooks/mutations/useUpdateEntrancePractice';
import { useEntrancePractice } from '@/hooks/useEntrancePractice';
import {
  renderWithProviders,
  createTestQueryClient
} from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import EntrancePracticeButton from './EntrancePracticeButton';

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn()
}));
vi.mock('@/hooks', () => ({ useOnlineStatus: () => true }));

const entrance = { id: 9, name: 'Cave' };
const TestButton = () => {
  const practice = useEntrancePractice({ entranceId: 9, userId: 2 });
  return (
    <EntrancePracticeButton
      entrance={entrance}
      status={practice.status}
      isSaving={practice.isSaving}
      updateStatus={practice.updateStatus}
    />
  );
};
const setup = initial => {
  vi.clearAllMocks();
  let status = initial;
  const getProfile = () => ({
    id: 2,
    goalEntrances: status === 'goal' ? [entrance] : [],
    exploredEntrances: status === 'explored' ? [entrance] : []
  });
  apiGet.mockImplementation(async () => getProfile());
  apiPut.mockImplementation(async (_, body) => {
    status = body.status;
  });
  apiDelete.mockImplementation(async () => {
    status = 'none';
  });
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(entranceKeys.detail(9), entrance);
  renderWithProviders(
    <SnackbarProvider>
      <TestButton />
    </SnackbarProvider>,
    { queryClient, messages }
  );
  return queryClient;
};
const choose = async (label, action) => {
  fireEvent.click(await screen.findByRole('button', { name: label }));
  fireEvent.click(await screen.findByRole('menuitem', { name: action }));
};
const url = expect.stringContaining('/entrances/9/cavers/2/practice');

it.each([
  ['none', 'Mark as', 'Mark as a goal', 'goal', 'Goal'],
  ['none', 'Mark as', 'Mark as visited', 'explored', 'Visited'],
  ['goal', 'Goal', 'Mark as visited', 'explored', 'Visited'],
  ['goal', 'Goal', 'Remove from goals', 'none', 'Mark as'],
  ['explored', 'Visited', 'Move back to goals', 'goal', 'Goal'],
  ['explored', 'Visited', 'Remove from visited entrances', 'none', 'Mark as']
])(
  'from %s, opens %s, chooses %s and restores the previous status',
  async (initial, label, action, target, result) => {
    const client = setup(initial);
    await choose(label, action);
    expect(await screen.findByRole('button', { name: result })).toBeEnabled();
    if (target === 'none') expect(apiDelete).toHaveBeenCalledWith(url);
    else expect(apiPut).toHaveBeenCalledWith(url, { status: target });
    expect(apiDelete.mock.calls.length + apiPut.mock.calls.length).toBe(1);
    expect(client.getQueryState(entranceKeys.detail('9')).isInvalidated).toBe(
      true
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: label })).toBeEnabled()
    );
    expect(client.getQueryData(personKeys.detail(2)).goalEntrances).toEqual(
      initial === 'goal' ? [entrance] : []
    );
    expect(apiDelete.mock.calls.length + apiPut.mock.calls.length).toBe(2);
  }
);

it('blocks repeat clicks during a write and keeps the previous goal after failure', async () => {
  const client = setup('goal');
  const response = Promise.withResolvers();
  apiPut.mockReturnValueOnce(response.promise);
  await choose('Goal', 'Mark as visited');
  const button = screen.getByTestId('entrance-practice');
  await waitFor(() => expect(button).toBeDisabled());
  fireEvent.click(button);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  await act(async () => response.reject(new Error('Failure')));
  await waitFor(() => expect(button).toBeEnabled());
  expect(button).toHaveTextContent('Goal');
  expect(
    screen.queryByRole('button', { name: 'Undo' })
  ).not.toBeInTheDocument();
  expect(client.getQueryData(personKeys.detail(2)).goalEntrances).toEqual([
    entrance
  ]);
  expect(apiPut).toHaveBeenCalledTimes(1);
});

const BulkButton = () => {
  const { updateStatus } = useUpdateEntrancePractice(2);
  return (
    <button
      type="button"
      onClick={() =>
        updateStatus(
          [entrance, { id: 10, name: 'B' }, { id: 11, name: 'C' }],
          'goal'
        )
      }>
      Add
    </button>
  );
};
it('undoes only confirmed items after a partially successful selection', async () => {
  vi.clearAllMocks();
  apiPut
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValue(null);
  apiDelete.mockResolvedValue(null);
  const client = createTestQueryClient();
  const key = personKeys.detail(2);
  client.setQueryData(key, {
    id: 2,
    goalEntrances: [],
    exploredEntrances: [entrance]
  });
  renderWithProviders(
    <SnackbarProvider>
      <BulkButton />
    </SnackbarProvider>,
    { queryClient: client, messages }
  );
  fireEvent.click(screen.getByText('Add'));
  expect(
    await screen.findByText('Could not update the status of B.')
  ).toBeVisible();
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() =>
    expect(apiDelete).toHaveBeenCalledWith(
      expect.stringContaining('/entrances/11/cavers/2/practice')
    )
  );
  expect(apiDelete).toHaveBeenCalledTimes(1);
  expect(apiPut).toHaveBeenLastCalledWith(url, { status: 'explored' });
  expect(client.getQueryData(key).exploredEntrances).toEqual([entrance]);
});

it('restores a removed profile marker when both refreshes fail', async () => {
  const client = setup('goal');
  await screen.findByRole('button', { name: 'Goal' });
  const record = { ...entrance, latitude: 44, longitude: 3 };
  const key = personKeys.detail(2);
  act(() =>
    client.setQueryData(key, {
      id: 2,
      goalEntrances: [record],
      exploredEntrances: []
    })
  );
  apiGet.mockRejectedValue(new Error('503'));
  await choose('Goal', 'Remove from goals');
  const undo = await screen.findByRole('button', { name: 'Undo' });
  await waitFor(() => expect(client.getQueryState(key).status).toBe('error'));
  expect(apiGet).toHaveBeenLastCalledWith(
    expect.stringContaining('/cavers/2'),
    { cache: 'reload' }
  );
  fireEvent.click(undo);
  await waitFor(() => expect(apiPut).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(3));
  expect(client.getQueryData(key).goalEntrances).toEqual([record]);
});
