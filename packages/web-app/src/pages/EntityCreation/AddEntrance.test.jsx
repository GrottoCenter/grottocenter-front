import { useState } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import AddEntrance from './AddEntrance';

const mocks = vi.hoisted(() => ({
  userId: 1,
  onError: vi.fn(),
  remove: vi.fn()
}));
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ login: { authTokenDecoded: { id: mocks.userId } } })
}));
vi.mock('@/hooks', () => ({
  usePermissions: () => ({ isAuth: true }),
  useNotification: () => ({ onError: mocks.onError })
}));
vi.mock('@/hooks/usePersonalMarkers', () => ({
  useDeletePersonalMarker: accountId => ({
    mutateAsync: id => mocks.remove(id, accountId)
  })
}));
vi.mock('../../components/common/Layouts/Fixed/FixedContent', () => ({
  default: ({ content }) => content
}));
vi.mock('./entityConfig', () => ({ EntityIcon: () => null }));
vi.mock('../../components/appli/EntitiesForm', () => ({
  EntranceForm: ({ entranceValues, onCreated, onCancel }) => {
    const [isCreated, setIsCreated] = useState(false);
    return (
      <>
        <p>{JSON.stringify(entranceValues)}</p>
        <button
          type="button"
          onClick={async () => {
            await onCreated({ id: 42 });
            setIsCreated(true);
          }}>
          Success
        </button>
        {isCreated && <p>Entrance created</p>}
        <button type="button" onClick={() => onCreated({})}>
          No entrance
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </>
    );
  }
}));

const id = '820c5e87-b50b-4745-a042-3643ec0ff0ee';
const renderPage = (
  entry = {
    pathname: '/add',
    search: '?lat=45&lng=6',
    state: { personalMarker: { id, accountId: 1 } }
  }
) =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter initialEntries={['/map', entry]} initialIndex={1}>
        <Routes>
          <Route path="/add" element={<AddEntrance />} />
          <Route path="/map" element={<p>Map</p>} />
        </Routes>
      </MemoryRouter>
    </IntlProvider>
  );

beforeEach(() => {
  mocks.userId = 1;
  mocks.onError.mockClear();
  mocks.remove.mockReset().mockResolvedValue(null);
});

it('prefills coordinates and leaves the marker in place on cancellation', () => {
  renderPage();
  expect(screen.getByText('{"latitude":45,"longitude":6}')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByText('Map')).toBeInTheDocument();
  expect(mocks.remove).not.toHaveBeenCalled();
});

it('keeps the marker when the creation response lacks an entrance ID', () => {
  renderPage();
  fireEvent.click(screen.getByText('No entrance'));
  expect(mocks.onError).toHaveBeenCalledWith(
    messages['personalMarkers.cleanupError']
  );
  expect(mocks.remove).not.toHaveBeenCalled();
});

it('deletes the selected marker after a successful conversion without consulting local storage', async () => {
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  try {
    renderPage();
    fireEvent.click(screen.getByText('Success'));
    await waitFor(() =>
      expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(id, 1)
    );
    expect(mocks.onError).not.toHaveBeenCalled();
  } finally {
    read.mockRestore();
  }
});

it('keeps another account’s marker after switching accounts', () => {
  mocks.userId = 2;
  renderPage();
  fireEvent.click(screen.getByText('Success'));
  expect(mocks.remove).not.toHaveBeenCalled();
});

it('ignores a marker ID passed only in the URL', () => {
  renderPage(`/add?lat=45&lng=6&personalMarkerId=${id}`);
  fireEvent.click(screen.getByText('Success'));
  expect(mocks.remove).not.toHaveBeenCalled();
});

it('reports a failed marker deletion separately from successful entrance creation', async () => {
  mocks.remove.mockRejectedValue(new Error('Network unavailable'));
  renderPage();
  fireEvent.click(screen.getByText('Success'));
  await waitFor(() =>
    expect(mocks.onError).toHaveBeenCalledWith(
      messages['personalMarkers.cleanupError']
    )
  );
});

it('finishes entrance creation while marker cleanup is still pending', async () => {
  let rejectCleanup;
  mocks.remove.mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        rejectCleanup = reject;
      })
  );
  renderPage();
  fireEvent.click(screen.getByText('Success'));
  expect(await screen.findByText('Entrance created')).toBeInTheDocument();
  expect(mocks.onError).not.toHaveBeenCalled();
  await act(async () => rejectCleanup(new Error('Network unavailable')));
  expect(mocks.onError).toHaveBeenCalledWith(
    messages['personalMarkers.cleanupError']
  );
});
