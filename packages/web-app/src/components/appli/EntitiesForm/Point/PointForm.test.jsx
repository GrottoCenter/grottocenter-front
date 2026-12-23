import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { Controller } from 'react-hook-form';
import messages from '@/../public/lang/en.json';
import PointForm from './index';

vi.mock('@/hooks', () => ({
  useCave: () => ({ data: undefined }),
  useOnlineStatus: () => true
}));

vi.mock(
  '@/components/common/AutoCompleteSearch/CaveAutoCompleteSearch',
  () => ({
    default: ({ onSelection, inputRef, onBlur, error, helperText, value }) => (
      <>
        <input
          aria-label="Entrance or network"
          aria-invalid={error}
          ref={inputRef}
          onBlur={onBlur}
        />
        {error && <span>{helperText}</span>}
        <button
          type="button"
          onClick={() =>
            onSelection({ type: 'network', id: 11, name: 'Test cave' })
          }>
          Select cave
        </button>
        {value && (
          <button type="button" onClick={() => onSelection(null)}>
            Clear
          </button>
        )}
      </>
    )
  })
);

vi.mock('../utils/CoordinateFormSection', () => ({
  default: ({ control, formLatitudeKey, formLongitudeKey }) => (
    <>
      <Controller
        control={control}
        name={formLatitudeKey}
        render={({ field }) => <input aria-label="Latitude" {...field} />}
      />
      <Controller
        control={control}
        name={formLongitudeKey}
        render={({ field }) => <input aria-label="Longitude" {...field} />}
      />
    </>
  )
}));

const renderForm = values => {
  const onSubmit = vi.fn();
  render(
    <IntlProvider locale="en" messages={messages}>
      <PointForm
        values={values}
        isNew={!values}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />
    </IntlProvider>
  );
  return onSubmit;
};

const selectUnderground = () => {
  fireEvent.click(screen.getByRole('checkbox', { name: 'Underground' }));
};

const submit = () => fireEvent.click(screen.getByTestId('point-submit'));
describe('point associations', () => {
  it('allows standalone underground creation and an explicit network', async () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'New station' }
    });
    selectUnderground();
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'New station',
        underground: true
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Select cave' }));
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'New station',
        underground: true,
        networkId: 11
      })
    );
  });
  it.each(['entrance', 'network'])(
    'clears only an explicitly removed %s',
    async type => {
      const onSubmit = renderForm({
        id: 5,
        label: 'Station',
        underground: true,
        association: { type, id: 11 }
      });
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
      submit();
      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith({
          label: 'Station',
          underground: true,
          [`${type}Id`]: null
        })
      );
    }
  );
  it('reassigns equal ids across target types', async () => {
    const onSubmit = renderForm({
      id: 5,
      label: 'Station',
      underground: true,
      association: { type: 'entrance', id: 11 }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Select cave' }));
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'Station',
        underground: true,
        networkId: 11
      })
    );
  });
  it('preserves surface coordinates across classification changes', async () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByTestId('point-label').querySelector('input'), {
      target: { value: 'Surface station' }
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Latitude' }), {
      target: { value: '45.5' }
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Longitude' }), {
      target: { value: '6.5' }
    });

    selectUnderground();
    selectUnderground();
    submit();

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'Surface station',
        underground: false,
        latitude: 45.5,
        longitude: 6.5
      })
    );
  });
});

describe('point description', () => {
  const point = {
    id: 5,
    label: 'Existing station',
    underground: true,
    association: { type: 'network', id: 11 },
    description: 'Existing description'
  };

  it('limits and trims the optional description on creation', async () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'New station' }
    });
    selectUnderground();
    fireEvent.click(screen.getByRole('button', { name: 'Select cave' }));
    const description = screen.getByRole('textbox', { name: 'Description' });
    expect(description).toHaveAttribute('maxlength', '10000');
    fireEvent.change(description, { target: { value: 'x'.repeat(10001) } });
    submit();
    await waitFor(() => expect(description).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(description, {
      target: { value: '  Near the **lake**  ' }
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByText('lake').tagName).toBe('STRONG');
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Near the **lake**' })
      )
    );
  });

  it('prefills the description and omits it from an unrelated update', async () => {
    const onSubmit = renderForm(point);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue(
      point.description
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Renamed station' }
    });
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'Renamed station',
        underground: true
      })
    );
  });

  it.each([
    [null, 'A first line.\nA second line.', 'A first line.\nA second line.'],
    ['Existing description', '   ', null]
  ])(
    'updates the optional text from %j with %j',
    async (initial, value, expected) => {
      const onSubmit = renderForm({ ...point, description: initial });
      fireEvent.change(screen.getByRole('textbox', { name: 'Description' }), {
        target: { value }
      });
      submit();
      await waitFor(() =>
        expect(onSubmit).toHaveBeenCalledWith(
          expect.objectContaining({ description: expected })
        )
      );
    }
  );
});
