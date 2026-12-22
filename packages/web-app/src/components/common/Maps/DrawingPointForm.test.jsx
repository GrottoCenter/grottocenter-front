import { render, screen, fireEvent, within } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import { usePoints, useFilePosition, usePointDocuments } from '@/hooks';
import DrawingPointForm from './DrawingPointForm';

vi.mock('@/hooks', () => ({
  useDebounce: value => value,
  usePoints: vi.fn(),
  usePointDocuments: vi.fn(),
  useCreatePoint: () => ({}),
  useUpdatePoint: () => ({}),
  useFilePosition: vi.fn()
}));

it.each([
  null,
  { id: 2, label: 'South', description: null },
  { id: 2, label: 'South', description: 'Lower gallery' }
])('shows the description field immediately (%j)', point => {
  useFilePosition.mockReturnValue({});
  usePoints.mockReturnValue({});
  render(
    <IntlProvider messages={messages} locale="en">
      <DrawingPointForm
        point={point}
        fileId={8}
        position={{ u: 0.5, v: 0.5 }}
        associate={false}
        associations={[{ type: 'entrance', id: 1, name: 'First' }]}
        placedPoints={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    </IntlProvider>
  );
  const field = screen.getByRole('textbox', { name: 'Description' });
  expect(field).toBeVisible();
  expect(field).toHaveValue(point?.description ?? '');
  fireEvent.change(field, { target: { value: 'Upper gallery' } });
  expect(field).toHaveValue('Upper gallery');
});

it('never enables a global query and places only a valid underground point of the chosen cave', async () => {
  const mutate = vi.fn();
  useFilePosition.mockReturnValue({ mutate });
  usePointDocuments.mockReturnValue({ data: { total: 3 } });
  usePoints.mockReturnValue({
    isSuccess: true,
    data: {
      points: [
        {
          id: 2,
          label: 'South',
          association: { type: 'entrance', id: 1 },
          underground: true
        },
        {
          id: 3,
          label: 'Elsewhere',
          association: { type: 'network', id: 1 },
          underground: true
        },
        {
          id: 4,
          label: 'Outside',
          association: { type: 'entrance', id: 1 },
          underground: false
        },
        {
          id: 5,
          label: 'Placed',
          association: { type: 'entrance', id: 1 },
          underground: true
        },
        {
          id: 6,
          label: 'Empty',
          association: { type: 'entrance', id: 1 },
          underground: true,
          documentCount: 0
        }
      ],
      total: 5
    }
  });
  render(
    <IntlProvider messages={messages} locale="en">
      <DrawingPointForm
        fileId={8}
        position={{ u: 0, v: 1 }}
        associate
        associations={[
          { type: 'entrance', id: 1, name: 'First' },
          { type: 'network', id: 1, name: 'Second' }
        ]}
        placedPoints={[{ pointId: 5, documentCount: 2 }]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    </IntlProvider>
  );
  expect(usePoints).toHaveBeenLastCalledWith(
    expect.objectContaining({ enabled: false })
  );
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(await screen.findByRole('option', { name: /First/ }));
  expect(usePoints).toHaveBeenLastCalledWith(
    expect.objectContaining({ enabled: true, underground: true, entranceId: 1 })
  );
  const dialog = within(screen.getByRole('dialog', { hidden: true }));
  expect(dialog.queryByLabelText('Description')).toBeNull();
  expect(dialog.queryByText(/Elsewhere|Outside/)).toBeNull();
  const placed = dialog.getByRole('button', { name: /Placed/ });
  expect(placed).toHaveAttribute('aria-disabled', 'true');
  expect(within(placed).getByText('#5').tagName).toBe('BDI');
  expect(placed).not.toHaveTextContent('·');
  expect(within(placed).getByLabelText('Documents (2)')).toBeVisible();
  expect(dialog.getByLabelText('Documents (3)')).toBeVisible();
  expect(dialog.queryByLabelText('Documents (0)')).toBeNull();
  expect(usePointDocuments).toHaveBeenCalledWith(2, { size: 1 });
  expect(usePointDocuments.mock.calls.every(([id]) => id === 2)).toBe(true);
  fireEvent.click(dialog.getByText(/South/));
  fireEvent.click(dialog.getByTestId('save-drawing-point'));
  expect(mutate).toHaveBeenCalledWith(
    { fileId: 8, pointId: 2, position: { u: 0, v: 1 } },
    expect.anything()
  );
});
