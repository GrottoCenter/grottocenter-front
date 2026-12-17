import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/fr.json';
import DocumentAuthorLabel from './DocumentAuthorLabel';

it.each([
  ['CAVER', { name: 'Marie', surname: 'Dupont' }, 'Marie Dupont'],
  ['AUTHOR', { name: 'Marie', surname: 'Dupont' }, 'Marie Dupont'],
  ['AUTHOR', { name: 'Marie', surname: null }, 'mdupont'],
  ['CAVER', { name: null, surname: 'Dupont' }, 'mdupont'],
  ['AUTHOR', { name: ' ', surname: 'Dupont' }, 'mdupont'],
  [
    'AUTHOR',
    { id: 33, name: 'Unknown', surname: 'Unknown' },
    messages['authorDuplicates.unknownAuthor']
  ],
  [
    'AUTHOR',
    { id: 41378, name: 'Auteurs', surname: 'multiples' },
    messages['authorDuplicates.multipleAuthors']
  ],
  [
    undefined,
    { id: 33, name: 'Unknown', surname: 'Unknown' },
    messages['authorDuplicates.unknownAuthor']
  ]
])('formats a %s author with %j as %s', (type, fields, name) => {
  render(
    <IntlProvider locale="fr" messages={messages}>
      <button type="button">
        <DocumentAuthorLabel
          author={{ nickname: 'mdupont', type, ...fields }}
        />
      </button>
    </IntlProvider>
  );
  expect(screen.getByRole('button').textContent).toBe(name);
});

it('preserves organization labels without interpreting their type as a person type', () => {
  render(
    <IntlProvider locale="fr" messages={messages}>
      <button type="button">
        <DocumentAuthorLabel
          author={{ name: 'Caving group', type: 'SPELEOLOGY' }}
          entityType="organizations"
        />
      </button>
    </IntlProvider>
  );
  const button = screen.getByRole('button');
  expect(button.textContent).toBe('Caving group');
  expect(button).toHaveAccessibleName('Caving group');
});

it.each([
  ['CAVER', 'Caver'],
  ['AUTHOR', 'Author'],
  [undefined, null]
])(
  'keeps the person type accessible without a visible suffix (%s)',
  (type, label) => {
    render(
      <IntlProvider locale="fr" messages={messages}>
        <button type="button">
          <DocumentAuthorLabel author={{ nickname: 'Marie Dupont', type }} />
        </button>
      </IntlProvider>
    );
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent(/^Marie Dupont$/);
    expect(button).toHaveAccessibleName(
      label ? `${messages[label]} Marie Dupont` : 'Marie Dupont'
    );
  }
);
