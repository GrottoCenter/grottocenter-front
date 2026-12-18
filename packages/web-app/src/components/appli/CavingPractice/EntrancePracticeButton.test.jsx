import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { SnackbarProvider } from 'notistack';
import { apiGet, apiPut, apiDelete } from '@/api/client';
import { observePracticeChanges } from '@/api/practiceSync';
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

it('refreshes other tabs after a move and its undo', async () => {
  const first = setup('goal');
  const second = createTestQueryClient();
  const stopFirst = observePracticeChanges(first);
  const stopSecond = observePracticeChanges(second);
  try {
    await screen.findByRole('button', { name: 'Goal' });
    renderWithProviders(
      <SnackbarProvider>
        <TestButton />
      </SnackbarProvider>,
      { queryClient: second, messages }
    );
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Goal' })).toHaveLength(2)
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Goal' })[1]);
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Mark as visited' })
    );
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Visited' })).toHaveLength(2)
    );
    expect(first.getQueryState(entranceKeys.detail(9)).isInvalidated).toBe(
      true
    );
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Goal' })).toHaveLength(2)
    );
    expect(apiPut).toHaveBeenCalledTimes(2);
  } finally {
    stopFirst();
    stopSecond();
  }
});

it('does not delete a visit when a tab missed a goal change', async () => {
  setup('goal');
  await screen.findByRole('button', { name: 'Goal' });
  apiGet.mockResolvedValue({
    id: 2,
    goalEntrances: [],
    exploredEntrances: [entrance]
  });
  await choose('Goal', 'Remove from goals');
  expect(await screen.findByRole('button', { name: 'Visited' })).toBeEnabled();
  expect(
    await screen.findByText(
      'The status of Cave has changed. Check the updated status before trying again.'
    )
  ).toBeVisible();
  expect(apiGet).toHaveBeenNthCalledWith(
    2,
    expect.stringContaining('/cavers/2'),
    {
      cache: 'reload'
    }
  );
  expect(apiDelete).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('keeps the previous status if the check before removal fails', async () => {
  setup('explored');
  await screen.findByRole('button', { name: 'Visited' });
  apiGet.mockRejectedValueOnce(new Error('503'));
  await choose('Visited', 'Remove from visited entrances');
  expect(
    await screen.findByText('Could not update the status of Cave.')
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Visited' })).toBeEnabled();
  expect(apiDelete).not.toHaveBeenCalled();
});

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

it('explains why undo made no change after the status was updated elsewhere', async () => {
  const client = setup('goal');
  await choose('Goal', 'Mark as visited');
  const undo = await screen.findByRole('button', { name: 'Undo' });
  act(() =>
    client.setQueryData(personKeys.detail(2), {
      id: 2,
      goalEntrances: [],
      exploredEntrances: []
    })
  );
  fireEvent.click(undo);
  expect(
    await screen.findByText(messages['practice.undoUnavailable'])
  ).toBeVisible();
  expect(screen.getByRole('button', { name: 'Mark as' })).toBeEnabled();
  expect(apiPut).toHaveBeenCalledTimes(1);
  expect(apiDelete).not.toHaveBeenCalled();
});

const bulkSelection = [entrance, { id: 10, name: 'B' }, { id: 11, name: 'C' }];
const BulkButton = () => {
  const { updateStatus } = useUpdateEntrancePractice(2);
  return (
    <button type="button" onClick={() => updateStatus(bulkSelection, 'goal')}>
      Add
    </button>
  );
};

it('explains why bulk add was skipped when all entries are already goals', async () => {
  vi.clearAllMocks();
  const client = createTestQueryClient();
  client.setQueryData(personKeys.detail(2), {
    id: 2,
    goalEntrances: bulkSelection,
    exploredEntrances: []
  });
  renderWithProviders(
    <SnackbarProvider>
      <BulkButton />
    </SnackbarProvider>,
    { queryClient: client, messages }
  );
  fireEvent.click(screen.getByText('Add'));
  expect(
    await screen.findByText(messages['practice.alreadyInList'])
  ).toBeVisible();
  expect(apiPut).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
});

it('undoes only confirmed items after a partially successful selection', async () => {
  vi.clearAllMocks();
  apiPut
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockResolvedValue(null);
  apiDelete.mockResolvedValue(null);
  apiGet.mockResolvedValue({
    id: 2,
    goalEntrances: [{ id: 11, name: 'C' }],
    exploredEntrances: [entrance]
  });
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

it('reports a partial undo and preserves the status changed elsewhere', async () => {
  vi.clearAllMocks();
  apiPut.mockResolvedValue(null);
  apiDelete.mockResolvedValue(null);
  const client = createTestQueryClient();
  const key = personKeys.detail(2);
  client.setQueryData(key, {
    id: 2,
    goalEntrances: [],
    exploredEntrances: []
  });
  renderWithProviders(
    <SnackbarProvider>
      <BulkButton />
    </SnackbarProvider>,
    { queryClient: client, messages }
  );
  fireEvent.click(screen.getByText('Add'));
  const undo = await screen.findByRole('button', { name: 'Undo' });
  const [first, changedElsewhere, last] = bulkSelection;
  const updatedProfile = {
    id: 2,
    goalEntrances: [first, last],
    exploredEntrances: [changedElsewhere]
  };
  apiGet.mockResolvedValue(updatedProfile);
  act(() => client.setQueryData(key, updatedProfile));

  fireEvent.click(undo);

  expect(
    await screen.findByText(
      'Restored the previous status for 2 of 3 entrances.'
    )
  ).toBeVisible();
  expect(apiDelete.mock.calls).toEqual([
    [url],
    [expect.stringContaining('/entrances/11/cavers/2/practice')]
  ]);
  expect(client.getQueryData(key)).toEqual({
    id: 2,
    goalEntrances: [],
    exploredEntrances: [changedElsewhere]
  });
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
  apiGet
    .mockResolvedValueOnce(client.getQueryData(key))
    .mockRejectedValue(new Error('503'));
  await choose('Goal', 'Remove from goals');
  const undo = await screen.findByRole('button', { name: 'Undo' });
  await waitFor(() => expect(client.getQueryState(key).status).toBe('error'));
  expect(apiGet).toHaveBeenLastCalledWith(
    expect.stringContaining('/cavers/2'),
    { cache: 'reload' }
  );
  fireEvent.click(undo);
  await waitFor(() => expect(apiPut).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(apiGet).toHaveBeenCalledTimes(4));
  expect(client.getQueryData(key).goalEntrances).toEqual([record]);
});
