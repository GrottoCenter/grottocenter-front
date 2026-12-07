import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { IntlProvider } from 'react-intl';
import ContributionMarkdown from './ContributionMarkdown';

const renderMarkdown = body =>
  render(
    <MemoryRouter
      basename="/pr/1688"
      initialEntries={['/pr/1688/ui/entrances/7']}>
      <IntlProvider
        locale="en"
        messages={{ 'markdown.footnotes': 'Footnotes' }}>
        <ContributionMarkdown body={body} />
      </IntlProvider>
    </MemoryRouter>
  );

it.each(['#', '###'])(
  'places %s headings below their section and maintains the outline',
  prefix => {
    renderMarkdown(
      `${prefix} Main heading\n\n${prefix}# Details\n\nFirst line\nSecond line`
    );
    expect(
      screen.getByRole('heading', { name: 'Main heading', level: 5 })
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Details', level: 6 })
    ).toBeVisible();
    const paragraph = screen.getByText(/First line/);
    expect(paragraph.querySelector('br')).not.toBeNull();
    expect(paragraph).toHaveTextContent('Second line');
  }
);

it('distinguishes preview-relative, explicit absolute and legacy links without creating image requests', () => {
  renderMarkdown(
    [
      '[local](/ui/entrances/170585?tab=access#porch)',
      '[absolute](https://grottocenter.org/ui/entrances/170585)',
      'Contact person@example.org or see www.example.org.',
      '![external image](https://example.org/photo.png)',
      '<img src="https://example.org/raw.png">',
      '[inert](javascript:alert%281%29)',
      '`https://example.org/syntax`'
    ].join('\n\n')
  );

  expect(screen.getByRole('link', { name: 'local' })).toHaveAttribute(
    'href',
    '/pr/1688/ui/entrances/170585?tab=access#porch'
  );
  expect(screen.getByRole('link', { name: 'absolute' })).toHaveAttribute(
    'href',
    'https://grottocenter.org/ui/entrances/170585'
  );
  const emailLink = screen.getByRole('link', { name: 'person@example.org' });
  expect(emailLink).toHaveAttribute('href', 'mailto:person@example.org');
  expect(emailLink).toHaveAttribute(
    'rel',
    'ugc nofollow noopener noreferrer'
  );
  expect(
    within(emailLink).queryByTestId('markdown-external-link-icon')
  ).toBeNull();
  const externalLink = screen.getByRole('link', { name: 'www.example.org' });
  expect(externalLink).toHaveAttribute(
    'rel',
    'ugc nofollow noopener noreferrer'
  );
  expect(
    within(externalLink).getByTestId('markdown-external-link-icon')
  ).toBeVisible();
  expect(screen.getByRole('link', { name: 'external image' })).toBeVisible();
  expect(
    within(screen.getByRole('link', { name: 'absolute' })).queryByTestId(
      'markdown-external-link-icon'
    )
  ).toBeNull();
  expect(
    screen.getByText('<img src="https://example.org/raw.png">')
  ).toBeVisible();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.getByText('inert')).not.toHaveAttribute('href');
  expect(
    screen.queryByRole('link', { name: 'https://example.org/syntax' })
  ).toBeNull();
});

it('keeps reference IDs unique across contributions', () => {
  const body = 'Text[^a]\n\n[^a]: Note';
  render(
    <IntlProvider locale="en" messages={{ 'markdown.footnotes': 'Footnotes' }}>
      <article aria-label="First">
        <ContributionMarkdown body={body} />
      </article>
      <article aria-label="Second">
        <ContributionMarkdown body={body} />
      </article>
    </IntlProvider>
  );
  const refs = screen
    .getAllByRole('article')
    .map(article => within(article).getByRole('link', { name: '1' }));
  expect(refs[0].id).not.toBe(refs[1].id);
  refs.forEach(ref => {
    expect(document.getElementById(ref.hash.slice(1))).toHaveTextContent(
      'Note'
    );
    const label = document.getElementById(ref.getAttribute('aria-describedby'));
    expect(label).toHaveTextContent('Footnotes');
    expect(label).toHaveStyle({ position: 'absolute', margin: '-1px' });
  });
});
