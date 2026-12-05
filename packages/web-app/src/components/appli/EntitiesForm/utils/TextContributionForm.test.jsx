import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import messages from '@/../public/lang/en.json';
import { renderWithProviders } from '@/test/renderWithProviders';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';
import CreateDescriptionForm from '../Description';
import CreateLocationForm from '../Location';
import CreateHistoryForm from '../History';

vi.mock('@/hooks', () => ({
  useOnlineStatus: () => true,
  useLanguages: () => ({
    isSuccess: true,
    data: [
      { id: 'eng', refName: 'English' },
      { id: 'fra', refName: 'French' }
    ]
  })
}));

const forms = [
  ['description', CreateDescriptionForm],
  ['location', CreateLocationForm],
  ['history', CreateHistoryForm]
];

const renderForm = (element, locale = 'en') =>
  renderWithProviders(element, {
    messages,
    store: configureStore({
      reducer: () => ({
        intl: {
          locale,
          AVAILABLE_LANGUAGES: { en: { id: 'eng' }, fr: { id: 'fra' } }
        }
      })
    })
  });

describe.each(forms)('%s text contribution form', (name, Component) => {
  it('submits the expected fields with the current account language', async () => {
    const onSubmit = vi.fn();
    renderForm(
      <Component
        onSubmit={onSubmit}
        isNewDescription
        isNewLocation
        isNewHistory
      />,
      'fr'
    );
    fireEvent.change(screen.getByRole('textbox', { name: /Text/ }), {
      target: { value: 'Contribution body' }
    });
    const expected = { body: 'Contribution body', language: 'fra' };
    if (name === 'history') {
      expect(screen.queryByRole('textbox', { name: /Title/ })).toBeNull();
    } else {
      fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), {
        target: { value: 'Contribution title' }
      });
      expected.title = 'Contribution title';
    }
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(expected, expect.anything())
    );
  });

  it('retains the existing contribution identity and language when editing', async () => {
    const onSubmit = vi.fn();
    const values = {
      id: 14,
      body: 'Original body',
      language: 'fra',
      ...(name === 'history' ? {} : { title: 'Original title' })
    };
    renderForm(
      <Component
        onSubmit={onSubmit}
        values={values}
        isNewDescription={false}
        isNewLocation={false}
        isNewHistory={false}
      />
    );
    fireEvent.change(screen.getByRole('textbox', { name: /Text/ }), {
      target: { value: 'Updated body' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        { ...values, body: 'Updated body' },
        expect.anything()
      )
    );
  });
});

it('preserves the source when previewing and submits a labeled link', async () => {
  const onSubmit = vi.fn();
  renderForm(
    <CreateLocationForm
      isNewLocation={false}
      values={{
        title: 'Approach',
        body: '# Route\n\nReach the entrance.',
        language: 'eng'
      }}
      onSubmit={onSubmit}
    />
  );
  const body = screen.getByRole('textbox', { name: /Text/ });
  fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
  expect(
    screen.getByRole('heading', { name: 'Route', level: 5 })
  ).toBeVisible();
  fireEvent.click(screen.getByRole('tab', { name: 'Write' }));
  expect(body).toHaveValue('# Route\n\nReach the entrance.');
  body.setSelectionRange(19, 27);
  fireEvent.click(screen.getByRole('button', { name: 'Link' }));
  expect(screen.getByRole('textbox', { name: /Address/ })).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), {
    target: { value: 'porche' }
  });
  fireEvent.change(screen.getByRole('textbox', { name: /Address/ }), {
    target: { value: '/ui/entrances/170585' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
  expect(onSubmit).not.toHaveBeenCalled();
  const expected = '# Route\n\nReach the [porche](/ui/entrances/170585).';
  expect(body).toHaveValue(expected);
  fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
  expect(screen.getByRole('link', { name: 'porche' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ body: expected }),
      expect.anything()
    )
  );
});

it('reveals and focuses a required body when submitting from an empty preview', async () => {
  const onSubmit = vi.fn();
  renderForm(<CreateHistoryForm isNewHistory onSubmit={onSubmit} />);
  fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
  expect(screen.getByText('Nothing to preview yet.')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  const body = await screen.findByRole('textbox', { name: /Text/ });
  expect(body).toHaveFocus();
  expect(body).toHaveAttribute('aria-invalid', 'true');
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.change(body, { target: { value: 'Corrected body' } });
  await waitFor(() => expect(body).toHaveAttribute('aria-invalid', 'false'));
  expect(body).toBeVisible();
  expect(screen.getByRole('tab', { name: 'Write' })).toHaveAttribute(
    'aria-selected',
    'true'
  );
});

it.each([
  ['www.example.org', 'https://www.example.org', 'https://www.example.org/'],
  [
    'person@example.org',
    'mailto:person@example.org',
    'mailto:person@example.org'
  ],
  [
    'https://example.org/cave(1).pdf',
    'https://example.org/cave\\(1\\).pdf',
    'https://example.org/cave(1).pdf'
  ]
])('inserts a usable link for %s', (address, markdownAddress, href) => {
  renderForm(<CreateHistoryForm isNewHistory onSubmit={vi.fn()} />);
  const body = screen.getByRole('textbox', { name: /Text/ });
  fireEvent.click(screen.getByRole('button', { name: 'Link' }));
  const addressField = screen.getByRole('textbox', { name: /Address/ });

  fireEvent.change(addressField, { target: { value: 'not an address' } });
  fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
  expect(addressField).toHaveAttribute('aria-invalid', 'true');
  expect(body).toHaveValue('');

  fireEvent.change(addressField, { target: { value: address } });
  fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
  expect(body).toHaveValue(`[${address}](${markdownAddress})`);
  fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
  expect(screen.getByRole('link', { name: address })).toHaveAttribute(
    'href',
    href
  );
});

it('inserts a link at the textarea selection in a contribution with Windows line endings', () => {
  renderForm(
    <CreateHistoryForm
      isNewHistory={false}
      values={{
        body: 'Before\r\n\r\nFirst line\r\n\r\nsecond line after.',
        language: 'eng'
      }}
      onSubmit={vi.fn()}
    />
  );
  const body = screen.getByRole('textbox', { name: /Text/ });
  body.setSelectionRange(
    body.value.indexOf('First'),
    body.value.indexOf(' after')
  );
  fireEvent.click(screen.getByRole('button', { name: 'Link' }));
  expect(screen.getByRole('textbox', { name: 'Text' })).toHaveValue(
    'First line second line'
  );
  fireEvent.change(screen.getByRole('textbox', { name: /Address/ }), {
    target: { value: '/ui/entrances/170585' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
  expect(body).toHaveValue(
    'Before\n\n[First line second line](/ui/entrances/170585) after.'
  );
});

it('rejects empty required fields, focuses the title and allows correction', async () => {
  const onSubmit = vi.fn();
  renderForm(<CreateLocationForm onSubmit={onSubmit} isNewLocation />);
  const body = screen.getByRole('textbox', { name: /Text/ });
  const title = screen.getByRole('textbox', { name: /Title/ });
  fireEvent.submit(body.closest('form'));
  await waitFor(() => expect(body).toHaveAttribute('aria-invalid', 'true'));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(title).toHaveFocus();
  fireEvent.change(body, { target: { value: 'Valid body' } });
  fireEvent.change(title, { target: { value: 'Valid title' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
});

it('rejects an oversized prefilled title and accepts the boundary after correction', async () => {
  const onSubmit = vi.fn();
  renderForm(
    <CreateDescriptionForm
      onSubmit={onSubmit}
      isNewDescription={false}
      values={{
        title: 'x'.repeat(TEXT_LENGTH_LIMITS.TITLE + 1),
        body: 'Body',
        language: 'eng'
      }}
    />
  );
  const title = screen.getByRole('textbox', { name: /Title/ });
  fireEvent.submit(title.closest('form'));
  await waitFor(() => expect(title).toHaveAttribute('aria-invalid', 'true'));
  expect(onSubmit).not.toHaveBeenCalled();
  fireEvent.change(title, {
    target: { value: 'x'.repeat(TEXT_LENGTH_LIMITS.TITLE) }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
});

it('retains cancellation while an asynchronous submission is pending', async () => {
  let resolveSubmit;
  const onSubmit = vi.fn(
    () =>
      new Promise(resolve => {
        resolveSubmit = resolve;
      })
  );
  const onCancel = vi.fn();
  renderForm(
    <CreateHistoryForm
      isNewHistory
      onSubmit={onSubmit}
      closeForm={onCancel}
      values={{ body: 'Body', language: 'eng' }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Create' })).toBeDisabled()
  );
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledOnce();
  await act(async () => resolveSubmit());
  expect(screen.getByRole('button', { name: 'Create' })).toBeEnabled();
});
