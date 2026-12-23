import {
  render,
  screen,
  fireEvent,
  within,
  waitFor
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import {
  usePoints,
  useFilePosition,
  useCreatePoint,
  useUpdatePoint
} from '@/hooks';
import DrawingPointAssociationForm from './DrawingPointAssociationForm';
import DrawingPointForm from './DrawingPointForm';

vi.mock('@/hooks', () => ({
  useDebounce: value => value,
  usePoints: vi.fn(),
  useCreatePoint: vi.fn(() => ({})),
  useUpdatePoint: vi.fn(() => ({})),
  useFilePosition: vi.fn()
}));

it.each([
  null,
  { id: 2, label: 'South', description: null },
  { id: 2, label: 'South', description: 'Lower gallery' }
])('shows the description field immediately (%j)', point => {
  render(
    <IntlProvider messages={messages} locale="en">
      <DrawingPointForm
        canSave
        onSaveStart={vi.fn()}
        point={point}
        fileId={8}
        position={{ u: 0.5, v: 0.5 }}
        associations={[{ type: 'entrance', id: 1, name: 'First' }]}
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
  const onSaveStart = vi.fn();
  useFilePosition.mockReturnValue({ mutate });
  usePoints.mockReturnValue({
    isSuccess: true,
    data: {
      points: [
        {
          id: 2,
          label: 'South',
          documentCount: 3,
          association: { type: 'entrance', id: 1 },
          underground: true
        },
        {
          id: 3,
          label: 'Elsewhere',
          documentCount: 0,
          association: { type: 'network', id: 1 },
          underground: true
        },
        {
          id: 4,
          label: 'Outside',
          documentCount: 0,
          association: { type: 'entrance', id: 1 },
          underground: false
        },
        {
          id: 5,
          label: 'Placed',
          documentCount: 2,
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
      <DrawingPointAssociationForm
        canSave
        onSaveStart={onSaveStart}
        fileId={8}
        position={{ u: 0, v: 1 }}
        associations={[
          { type: 'entrance', id: 1, name: 'First' },
          { type: 'network', id: 1, name: 'Second' }
        ]}
        placedPointIds={new Set([5])}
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
  fireEvent.click(dialog.getByText(/South/));
  fireEvent.click(dialog.getByTestId('save-drawing-point'));
  expect(onSaveStart).toHaveBeenCalledTimes(1);
  expect(mutate).toHaveBeenCalledWith(
    { operation: 'place', fileId: 8, pointId: 2, position: { u: 0, v: 1 } },
    expect.anything()
  );
});

it.each([null, { id: 5, label: 'Station' }])(
  'validates a point name before saving %j',
  async point => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    const onSaveStart = vi.fn();
    const hook = point ? useUpdatePoint : useCreatePoint;
    hook.mockReturnValue({ mutate });
    render(
      <IntlProvider messages={messages} locale="en">
        <DrawingPointForm
          canSave
          onSaveStart={onSaveStart}
          fileId={8}
          point={point}
          position={point ? undefined : { u: 0, v: 1 }}
          associations={[{ type: 'network', id: 12 }]}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </IntlProvider>
    );
    const input = screen.getByRole('textbox', { name: /Name/ });
    await user.clear(input);
    await user.type(input, '   ');
    await user.click(screen.getByTestId('save-drawing-point'));
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(mutate).not.toHaveBeenCalled();
    expect(onSaveStart).not.toHaveBeenCalled();
    await user.type(input, 'P25 ');
    await user.type(
      screen.getByRole('textbox', { name: 'Description' }),
      '  Shaft  '
    );
    await user.click(screen.getByTestId('save-drawing-point'));
    const target = point
      ? { id: 5 }
      : {
          networkId: 12,
          underground: true,
          initialPosition: { u: 0, v: 1, fileId: 8, pageNumber: 1 }
        };
    expect(onSaveStart).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith(
      { ...target, label: 'P25', description: 'Shaft' },
      expect.anything()
    );
  }
);
