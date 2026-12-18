import { screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/fr.json';
import PointObservations from './PointObservations';

it('localizes observation types in API order and keeps unfamiliar types readable', () => {
  const observations = [
    { id: 8, observationTypeCode: 'human_activities' },
    { id: 6, observationTypeCode: 'biospeleological_observation' },
    { id: 3, observationTypeCode: 'new_type' }
  ];
  renderWithProviders(
    <MemoryRouter>
      <PointObservations observations={observations} />
    </MemoryRouter>,
    { locale: 'fr', messages }
  );
  const rows = screen.getAllByRole('listitem');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Intégration des données scientifiques en cours.'
  );
  expect(rows).toHaveLength(3);
  expect(rows[0]).toHaveTextContent('Activités humaines (#8)');
  expect(rows[1]).toHaveTextContent('Observation biospéologique (#6)');
  expect(rows[2]).toHaveTextContent('new type (#3)');
  expect(screen.queryByText(/les plus récentes/)).not.toBeInTheDocument();
});
