import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import renderWithProviders from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import Header from './Header';

it.each(['', '/pr/1683'])('links to the map and entrances under %j', base => {
  renderWithProviders(
    <MemoryRouter basename={base} initialEntries={[`${base}/ui`]}>
      <Header />
    </MemoryRouter>,
    { messages }
  );

  expect(screen.getByRole('link', { name: 'Explore the map' })).toHaveAttribute(
    'href',
    `${base}/ui/map`
  );
  expect(
    screen.getByRole('link', { name: 'Find an entrance' })
  ).toHaveAttribute('href', `${base}/ui/entrances`);
});
