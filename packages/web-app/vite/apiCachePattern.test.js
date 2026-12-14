import { buildApiCachePattern } from './apiCachePattern.mjs';

// A plain origin on purpose: buildApiCachePattern must escape it.
const origin = 'https://api.example.org';
const pattern = buildApiCachePattern(origin);

it.each([
  '/api/v1/account/personal-markers',
  '/api/v1/account/personal-markers/820c5e87-b50b-4745-a042-3643ec0ff0ee',
  '/api/v1/account/personal-markers?x=1',
  '/api/v2/account/personal-markers',
  '/api/v1/geoloc/entrances?sw_lat=45',
  '/api/v1/geoloc/entrances?zoom=13&sw_lat=45'
])('keeps %s out of the shared API cache', path => {
  expect(pattern.test(`${origin}${path}`)).toBe(false);
});

it.each(['/api/v1/account', '/api/v1/entrances/1'])(
  'still caches %s only from the configured origin',
  path => {
    expect(pattern.test(`${origin}${path}`)).toBe(true);
    expect(pattern.test(`https://apiXexample.org${path}`)).toBe(false);
    expect(pattern.test(`https://other.example.org${path}`)).toBe(false);
  }
);

it('disables API caching when no origin is configured', () => {
  expect(buildApiCachePattern(null)).toBeNull();
});
