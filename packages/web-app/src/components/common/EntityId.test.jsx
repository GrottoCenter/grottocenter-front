import { render, screen } from '@testing-library/react';
import EntityId from './EntityId';
import PageHeader from './Layouts/PageHeader';

it.each([42, '42'])('keeps the ID outside the page heading (%j)', id => {
  render(<PageHeader title="Grotte Papy" entityId={id} subheader="Vercors" />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    /^Grotte Papy$/
  );
  expect(screen.getByText('#42')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByText('Vercors')).toBeVisible();
});

it.each([null, undefined, '', 'FR', 'FR-38', 'org-42'])(
  'skips missing identifiers and non-numeric codes (%j)',
  id => {
    const { container } = render(<EntityId id={id} />);
    expect(container).toBeEmptyDOMElement();
  }
);

it('omits a repeated fallback and waits for the title to load', () => {
  const { rerender } = render(<PageHeader entityId={42} />);
  expect(screen.queryByText('#42')).toBeNull();
  rerender(<PageHeader title="#42" entityId={42} />);
  expect(screen.getAllByText('#42')).toHaveLength(1);
});
