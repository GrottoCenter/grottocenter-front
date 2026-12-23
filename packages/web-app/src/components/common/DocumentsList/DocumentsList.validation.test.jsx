import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import messages from '@/../public/lang/en.json';
import renderWithProviders from '@/test/renderWithProviders';
import DocumentsList from './DocumentsList';

const renderDocument = (document, { compact = false, locale = 'en' } = {}) =>
  renderWithProviders(
    <MemoryRouter>
      <DocumentsList
        compact={compact}
        documents={[{ id: 1, title: 'Cave survey', ...document }]}
      />
    </MemoryRouter>,
    { messages, locale }
  );

it.each([
  ['2026-09-05', 'fr', '05/09/2026'],
  ['2026-09-05', 'en', '09/05/2026'],
  ['2026-09', 'fr', 'septembre 2026'],
  ['2026', 'fr', '2026']
])(
  'prefixes a compact report with its %s publication date in %s',
  (datePublication, locale, expected) => {
    renderDocument(
      {
        type: 'Report',
        datePublication,
        description: 'Climb above the shaft.'
      },
      { compact: true, locale }
    );
    const date = screen.getByText(expected, { selector: 'time' });
    expect(date).toHaveAttribute('datetime', datePublication);
    expect(date.parentElement).toHaveTextContent(
      `${expected} — Climb above the shaft.`
    );
  }
);

it('shows just the date when a compact document has no summary', () => {
  renderDocument(
    { type: 'Article', datePublication: '2026', description: '  ' },
    { compact: true }
  );
  expect(screen.getByText('2026').parentElement).toHaveTextContent(/^2026$/);
});

it.each([
  ['Image', '2026-09-05', true],
  ['Still Image', '2026', true],
  ['Report', undefined, true],
  ['Report', '2026-02-31', true],
  ['Report', '2026-09-05', false]
])(
  'omits the date for %s with %s and compact=%s',
  (type, datePublication, compact) => {
    const { container } = renderDocument(
      {
        type,
        datePublication,
        dateInscription: '2026-09-08',
        description: 'Summary'
      },
      { compact }
    );
    expect(container.querySelector('time')).toBeNull();
    expect(screen.getByText('Summary')).toBeVisible();
  }
);

it('keeps the document type accessible beside the title in compact cards', () => {
  renderWithProviders(
    <MemoryRouter>
      <DocumentsList
        compact
        documents={[
          {
            id: 1,
            title: 'Cave survey',
            type: 'Image',
            validationStatus: 'pending'
          }
        ]}
      />
    </MemoryRouter>,
    { messages }
  );
  expect(screen.getByRole('link', { name: 'Cave survey' })).toBeVisible();
  expect(screen.getByTestId('document-validation-badge')).toBeVisible();
  expect(screen.getByRole('img', { name: 'Image' })).toBeVisible();
  expect(
    screen.queryByText('Image', { selector: 'span' })
  ).not.toBeInTheDocument();
});

it('asks for confirmation before unlinking from a compact point card', async () => {
  const user = userEvent.setup();
  const onUnlink = vi.fn();
  const document = { id: 1, title: 'Cave survey', type: 'Image' };
  renderWithProviders(
    <MemoryRouter>
      <DocumentsList compact documents={[document]} onUnlink={onUnlink} />
    </MemoryRouter>,
    { messages }
  );
  await user.click(
    screen.getByRole('button', { name: 'Unlink this document' })
  );
  expect(onUnlink).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Yes' }));
  expect(onUnlink).toHaveBeenCalledWith(document);
});

it.each([
  ['pending', 'Awaiting validation'],
  ['modificationPending', 'Awaiting re-validation'],
  ['rejected', 'Rejected']
])(
  'uses the API status %s even when legacy fields disagree',
  (validationStatus, label) => {
    renderDocument({ validationStatus, isValidated: true });
    expect(screen.getByTestId('document-validation-badge')).toHaveTextContent(
      label
    );
    expect(screen.queryByText('Not validated')).not.toBeInTheDocument();
  }
);

it.each(['validated', undefined, 'future'])(
  'omits the badge for %s without falling back to legacy moderation fields',
  validationStatus => {
    renderDocument({
      validationStatus,
      isValidated: false,
      validator: { id: 9 },
      dateValidation: '2026-01-01'
    });
    expect(screen.getByRole('link', { name: 'Cave survey' })).toBeVisible();
    expect(
      screen.queryByTestId('document-validation-badge')
    ).not.toBeInTheDocument();
  }
);
