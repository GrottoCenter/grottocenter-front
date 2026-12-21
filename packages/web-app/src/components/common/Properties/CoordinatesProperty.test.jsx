import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';
import * as coordinatePreference from '@/hooks/useCoordinatePreference';
import copyToClipboard from '@/utils/clipboard';
import messages from '../../../../public/lang/en.json';
import CoordinatesProperty from './CoordinatesProperty';

vi.mock('@/hooks', () => ({
  ...coordinatePreference,
  useNotification: () => ({ onSuccess: vi.fn() }),
  useProjections: () => []
}));
vi.mock('@/utils/clipboard', () => ({ default: vi.fn() }));

const renderCoordinates = ({ latitude, longitude, country }) =>
  render(
    <MemoryRouter>
      <IntlProvider locale="en" messages={messages}>
        <CoordinatesProperty
          latitude={latitude}
          longitude={longitude}
          country={country}
        />
      </IntlProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

it('displays and copies zero coordinates with map links', async () => {
  renderCoordinates({ latitude: 0, longitude: 0 });

  expect(screen.getByText('Coordinates (WGS84)')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Copy coordinates' }));
  await waitFor(() =>
    expect(copyToClipboard).toHaveBeenCalledWith('0.0000° N, 0.0000° E')
  );
  expect(
    screen.getByRole('button', { name: 'Open on map' })
  ).toBeInTheDocument();
});

it('keeps the label and copied value in the preferred coordinate system', async () => {
  localStorage.setItem('preferredCoordinateSystem', 'DMS');
  renderCoordinates({ latitude: 45.5, longitude: 6.5 });

  expect(screen.getByText('Coordinates (DMS)')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Copy coordinates' }));
  await waitFor(() =>
    expect(copyToClipboard).toHaveBeenCalledWith(expect.stringContaining('30'))
  );
  expect(copyToClipboard.mock.calls[0][0]).not.toContain('45.5000');
});

it.each(['FR', 'GF', 'GP', 'MQ', 'RE', 'YT', 'BL', 'MF', 'PM'])(
  'uses WGS84 longitude first for the IGN centre and marker in %s',
  country => {
    localStorage.setItem('preferredCoordinateSystem', 'DMS');
    renderCoordinates({ latitude: -21.2446, longitude: 55.4781, country });
    fireEvent.click(screen.getByRole('button', { name: 'Open on map' }));

    expect(screen.getAllByRole('menuitem')).toHaveLength(3);
    const link = screen.getByRole('menuitem', { name: 'cartes.gouv.fr' });
    expect(link).toHaveAttribute(
      'href',
      'https://cartes.gouv.fr/explorer-les-cartes/?c=55.4781,-21.2446&z=17&p=55.4781,-21.2446&permalink=yes'
    );
  }
);

it.each(['CH', undefined])(
  'keeps only the two worldwide map links for country %s',
  country => {
    renderCoordinates({ latitude: 46.5, longitude: 6, country });
    fireEvent.click(screen.getByRole('button', { name: 'Open on map' }));

    const links = screen.getAllByRole('menuitem');
    expect(links.map(link => link.href)).toEqual([
      'https://www.openstreetmap.org/?mlat=46.5&mlon=6',
      'https://www.google.com/maps/search/?api=1&query=46.5,6'
    ]);
    links.forEach(link => {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });
  }
);

it.each([
  { latitude: null, longitude: 6 },
  { latitude: 45, longitude: undefined },
  { latitude: NaN, longitude: 6 },
  { latitude: 45, longitude: Infinity }
])('hides incomplete or non-finite coordinates: %j', props => {
  const { container } = renderCoordinates(props);
  expect(container).toBeEmptyDOMElement();
});
