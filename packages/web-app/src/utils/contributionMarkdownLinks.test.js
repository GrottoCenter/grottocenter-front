import { resolveMarkdownLink } from './contributionMarkdownLinks';

const staging = 'https://staging.grottocenter.org/pr/1688/ui/entrances/2';

it('uses a staging basename for relative app paths and preserves explicit absolute links', () => {
  expect(
    resolveMarkdownLink('/ui/entrances/170585?tab=info#porch', staging)
  ).toEqual({
    to: '/ui/entrances/170585?tab=info#porch',
    href: 'https://staging.grottocenter.org/pr/1688/ui/entrances/170585?tab=info#porch',
    icon: 'entrances',
    isExternal: false
  });
  expect(
    resolveMarkdownLink('https://grottocenter.org/ui/entrances/170585', staging)
  ).toEqual({
    to: null,
    href: 'https://grottocenter.org/ui/entrances/170585',
    icon: 'entrances',
    isExternal: false
  });
});

it('recognizes entity links using the legacy www host', () => {
  const legacyUrl = new URL('https://grottocenter.org/ui/entrances/170585');
  legacyUrl.hostname = ['www', legacyUrl.hostname].join('.');
  expect(resolveMarkdownLink(legacyUrl.href, staging)).toEqual({
    to: null,
    href: legacyUrl.href,
    icon: 'entrances',
    isExternal: false
  });
});

it.each([
  ['https://example.org/reference', true],
  ['mailto:person@example.org', true],
  ['?tab=access', false],
  ['#access', false],
  ['https://grottocenter.org/ui/massifs/4', false]
])('identifies user-generated external destinations (%s)', (url, expected) => {
  expect(resolveMarkdownLink(url, staging).isExternal).toBe(expected);
});

it.each([
  ['https://grottocenter.org/ui/caves/7', 'caves'],
  ['https://grottocenter.org/ui/countries/FR/regions/FR-04', 'regions'],
  [
    'https://staging.grottocenter.org/pr/1689/ui/documents/44#files',
    'documents'
  ],
  ['https://grottocenter.org.evil.example/ui/entrances/4', null],
  ['https://example.org/ui/massifs/4', null],
  ['#access', null],
  ['/ui/entrances/170585/edit', null],
  ['/ui/entrances', null]
])('uses entity icons only on recognized detail routes (%s)', (url, icon) => {
  expect(resolveMarkdownLink(url, staging).icon).toBe(icon);
});

it.each([
  // The blocked protocol is fixture data for the URL filter.
  // eslint-disable-next-line no-script-url
  'javascript:alert(1)',
  'data:text/html,test',
  'java\nscript:alert(1)',
  '/\\example.com'
])('filters unsafe destinations (%s)', url =>
  expect(resolveMarkdownLink(url, staging)).toBeNull()
);
