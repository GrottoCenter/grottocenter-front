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
          onClick={() => onSelection({ id: 11, name: 'Test cave' })}>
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
const caveInput = () => screen.getByLabelText('Entrance or network');

// #1696 / grottocenter-api#1978: replace the cave picker mock and caveId
// fixtures with typed entrance/network selections. Assert mutually exclusive
// IDs on create, no IDs on an unchanged PATCH and one null on surface detach.
// Keep validation blocking underground points without an association.
describe('underground point cave validation', () => {
  it('blocks creation after classification and accepts a selected cave', async () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByTestId('point-label').querySelector('input'), {
      target: { value: 'New station' }
    });
    selectUnderground();
    submit();
    await waitFor(() => expect(caveInput()).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(caveInput()).toHaveAttribute('aria-invalid', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Select cave' }));
    submit();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        label: 'New station',
        underground: true,
        caveId: 11
      })
    );
  });

  it.each([true, false])(
    'blocks an unassociated edit after underground was %s',
    async underground => {
      const onSubmit = renderForm({
        id: 5,
        label: 'Legacy station',
        underground,
        caveId: null,
        latitude: 45,
        longitude: 6
      });
      if (!underground) selectUnderground();
      submit();
      await waitFor(() => expect(caveInput()).toHaveFocus());
      expect(onSubmit).not.toHaveBeenCalled();
      expect(caveInput()).toHaveAttribute('aria-invalid', 'true');
    }
  );

  it('blocks editing after the associated cave is cleared', async () => {
    const onSubmit = renderForm({
      id: 5,
      label: 'Existing station',
      underground: true,
      caveId: 11
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Clear' }));
    submit();
    await waitFor(() => expect(caveInput()).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();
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
        caveId: null,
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
    caveId: 11,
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
        underground: true,
        caveId: 11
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
