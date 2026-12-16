import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import NetworkProperties from '@/components/appli/Network/Properties';
import { getOrganizationIconSource } from '@/utils/organizationIcons';
import Properties from './Properties';

const cave = {
  id: 7,
  depth: 40,
  length: 120,
  temperature: 8,
  exploringOrganizations: [
    { id: 9, name: 'Exploring organization', type: 'SPELEOLOGY' }
  ]
};

const renderProperties = element =>
  renderWithProviders(<MemoryRouter>{element}</MemoryRouter>, { messages });

const expectExploringOrganization = () => {
  const link = screen.getByRole('link', { name: 'Exploring organization' });
  expect(link).toHaveAttribute('href', '/ui/organizations/9');
  expect(link.parentElement.parentElement.querySelector('img')).toHaveAttribute(
    'src',
    getOrganizationIconSource('SPELEOLOGY')
  );
};

it('groups the photo and contribution with visit information and the map with location', () => {
  renderProperties(
    <Properties
      entrance={{
        id: 42,
        city: 'Example city',
        region: 'Example region',
        cave,
        hasBat: true
      }}
      featuredImage={<a href="/image">Featured image</a>}
      map={<a href="/map">Entrance map</a>}
      canAddImage
    />
  );
  expect(screen.getByTestId('entrance-location')).toHaveTextContent(
    'Example city, Example region'
  );
  expect(screen.getByTestId('entrance-location')).toContainElement(
    screen.getByRole('link', { name: 'Entrance map' })
  );
  const visit = screen.getByTestId('entrance-visit');
  expect(visit).toContainElement(
    screen.getByRole('link', { name: 'Featured image' })
  );
  const addImage = screen.getByRole('link', { name: 'Image' });
  expect(visit).toContainElement(addImage);
  expect(addImage).toHaveAttribute(
    'href',
    '/ui/entity/add/document?entranceId=42&type=Image'
  );
  expect(
    screen.getByRole('group', { name: 'Interest of the visit' })
  ).toBeVisible();
  expect(
    screen.queryByRole('heading', { name: 'Interest of the visit' })
  ).not.toBeInTheDocument();
  expect(screen.getByText('40 m')).toBeVisible();
  expect(screen.getByText('120 m')).toBeVisible();
  expect(screen.getByText('Bat habitat')).toBeVisible();
  expectExploringOrganization();
  for (const title of [
    'Location',
    'Characteristics',
    'Visit',
    'Hazards & restrictions',
    'Exploring organizations'
  ]) {
    expect(
      screen.getByRole('heading', { name: title, level: 2 })
    ).toBeVisible();
  }
});

it('retains conditional panels on deleted and minimally described entrances', () => {
  renderProperties(<Properties entrance={{ id: 42, isDeleted: true }} />);
  expect(screen.getAllByRole('heading')).toHaveLength(1);
  expect(screen.getByRole('heading', { name: 'Location' })).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Open map' })
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Not rated')).toBeNull();
});

it('links to an entrance at zero latitude only when its location can be viewed', () => {
  const entrance = { id: 42, latitude: 0, longitude: 6, isSensitive: true };
  const linkName = 'Open map';
  const { rerender } = renderProperties(<Properties entrance={entrance} />);
  expect(
    screen.queryByRole('link', { name: linkName })
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/^Coordinates \(/)).not.toBeInTheDocument();

  rerender(
    <MemoryRouter>
      <Properties entrance={entrance} canViewLocation />
    </MemoryRouter>
  );
  const mapLink = screen.getByRole('link', { name: linkName });
  expect(screen.getByText(/^Coordinates \(/)).toBeVisible();
  expect(mapLink).toBeVisible();
  expect(mapLink).toHaveAttribute('href', '/ui/map/0,6,16?entity=entrance:42');
});

it('shows help beside the data-quality heading and keeps the category details interactive', async () => {
  renderProperties(
    <Properties
      entrance={{ id: 42 }}
      dataQuality={{ total: 72, categories: { general: 80 } }}
    />
  );
  expect(screen.getByText('80%')).not.toBeVisible();
  const details = screen.getByRole('button', { name: 'Details by category' });
  expect(details).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(details);
  expect(details).toHaveAttribute('aria-expanded', 'true');
  await waitFor(() => expect(screen.getByText('80%')).toBeVisible());
  fireEvent.click(details);
  await waitFor(() => expect(screen.getByText('80%')).not.toBeVisible());

  const heading = screen.getByRole('heading', { name: 'Data quality' });
  const help = screen.getByRole('button', { name: 'Data quality computation' });
  expect(heading.nextElementSibling).toBe(help);
  fireEvent.click(help);
  expect(
    screen.getByRole('heading', { name: 'Data quality computation' })
  ).toBeVisible();
});

it('keeps network help beside Characteristics even without property values', () => {
  const { rerender } = renderProperties(
    <NetworkProperties cave={cave} isLoading={false} />
  );
  expect(
    screen.getByRole('heading', { name: 'Characteristics', level: 2 })
  ).toBeVisible();
  expect(screen.getByText('8 °C')).toBeVisible();
  expectExploringOrganization();
  rerender(
    <MemoryRouter>
      <NetworkProperties cave={{ id: 7 }} isLoading={false} />
    </MemoryRouter>
  );
  const heading = screen.getByRole('heading', {
    name: 'Characteristics',
    level: 2
  });
  const help = screen.getByRole('button', { name: 'What is a network?' });
  expect(heading.nextElementSibling).toBe(help);
  expect(screen.queryByText('8 °C')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: 'Exploring organizations' })
  ).not.toBeInTheDocument();
});
