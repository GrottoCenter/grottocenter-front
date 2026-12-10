import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { IntlProvider } from 'react-intl';
import {
  personalMarkersStorageKey,
  parsePersonalMarkers
} from '@/utils/personalMarkers';
import messages from '@/../public/lang/en.json';
import AddEntrance from './AddEntrance';

const mocks = vi.hoisted(() => ({ userId: 1, onError: vi.fn() }));
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ login: { authTokenDecoded: { id: mocks.userId } } })
}));
vi.mock('@/hooks', () => ({
  usePermissions: () => ({ isAuth: true }),
  useNotification: () => ({ onError: mocks.onError })
}));
vi.mock('../../components/common/Layouts/Fixed/FixedContent', () => ({
  default: ({ content }) => content
}));
vi.mock('./entityConfig', () => ({ EntityIcon: () => null }));
vi.mock('../../components/appli/EntitiesForm', () => ({
  EntranceForm: ({ entranceValues, onCreated, onCancel }) => (
    <>
      <p>{JSON.stringify(entranceValues)}</p>
      <button type="button" onClick={() => onCreated({ id: 42 })}>
        Success
      </button>
      <button type="button" onClick={() => onCreated({})}>
        No entrance
      </button>
      <button type="button" onClick={onCancel}>
        Cancel
      </button>
    </>
  )
}));

const marker = { id: 'source', lat: 45, lng: 6 };
const key = personalMarkersStorageKey(1);
const renderPage = () =>
  render(
    <IntlProvider locale="en" messages={messages}>
      <MemoryRouter
        initialEntries={['/map', '/add?lat=45&lng=6&personalMarkerId=source']}
        initialIndex={1}>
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
  localStorage.clear();
  localStorage.setItem(key, JSON.stringify({ version: 1, markers: [marker] }));
});
afterEach(() => vi.restoreAllMocks());

it('prefills coordinates and keeps the marker on cancellation', () => {
  renderPage();
  expect(screen.getByText('{"latitude":45,"longitude":6}')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Cancel'));
  expect(screen.getByText('Map')).toBeInTheDocument();
  expect(parsePersonalMarkers(localStorage.getItem(key))).toEqual([marker]);
});

it('keeps the marker and reports a cleanup failure when the response lacks an entrance ID', () => {
  renderPage();
  fireEvent.click(screen.getByText('No entrance'));
  expect(mocks.onError).toHaveBeenCalledWith(
    messages['personalMarkers.cleanupError']
  );
  expect(parsePersonalMarkers(localStorage.getItem(key))).toEqual([marker]);
});

it('removes only the source marker after success', async () => {
  const other = { id: 'other', lat: 46, lng: 7 };
  localStorage.setItem(
    key,
    JSON.stringify({ version: 1, markers: [marker, other] })
  );
  renderPage();
  fireEvent.click(screen.getByText('Success'));
  await waitFor(() =>
    expect(parsePersonalMarkers(localStorage.getItem(key))).toEqual([other])
  );
});

it("does not remove another account's marker from a crafted URL", () => {
  mocks.userId = 2;
  renderPage();
  fireEvent.click(screen.getByText('Success'));
  expect(parsePersonalMarkers(localStorage.getItem(key))).toEqual([marker]);
});

it('reports failed local cleanup without turning successful creation into an error', async () => {
  renderPage();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  fireEvent.click(screen.getByText('Success'));
  await waitFor(() =>
    expect(mocks.onError).toHaveBeenCalledWith(
      messages['personalMarkers.cleanupError']
    )
  );
  expect(parsePersonalMarkers(localStorage.getItem(key))).toEqual([marker]);
});
