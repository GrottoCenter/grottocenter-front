import { runInNewContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import {
  mapDetailCacheKey,
  cachedProfileResponse
} from './mapDetailCacheKey.mjs';

// Exercise the serialized hook, as Workbox does, without module bindings.
const cacheKey = runInNewContext(`(${mapDetailCacheKey.toString()})`, {
  globalThis: { URL, crypto: webcrypto, TextEncoder }
});
const keyFor = (path, token, prefix = '') =>
  cacheKey({
    request: new Request(`https://api.example.org${prefix}/api/v1/${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
  });

it.each(
  [
    'entrances/1',
    'caves/2',
    'massifs/3',
    'organizations/4',
    'cavers/5'
  ].flatMap(path =>
    ['', '/grottocenter', '/proxy/grottocenter'].map(prefix => [path, prefix])
  )
)(
  'isolates %s under prefix "%s" by session without exposing the bearer',
  async (path, prefix) => {
    const anonymous = await keyFor(path, null, prefix);
    const alice = await keyFor(path, 'alice-token', prefix);
    const bob = await keyFor(path, 'bob-token', prefix);
    expect(new Set([anonymous, alice, bob]).size).toBe(3);
    expect(alice).toBe(await keyFor(path, 'alice-token', prefix));
    expect(alice).not.toContain('alice-token');
    expect(anonymous).toContain('__gc_session=anonymous');
    expect(anonymous).not.toBe(
      `https://api.example.org${prefix}/api/v1/${path}`
    );
  }
);

it.each([
  'geoloc/entrances?zoom=13',
  'geoloc/entrancesCoordinates',
  'massifs/3/statistics',
  'languages'
])('leaves the cache key for %s unchanged', async path => {
  expect(await keyFor(path, 'alice-token')).toBe(
    `https://api.example.org/api/v1/${path}`
  );
});

it.each([null, 'alice-token'])(
  'keeps the same cache key when the visit trace id changes (%s)',
  async token => {
    const url = 'https://api.example.org/api/v1/entrances/1';
    const keys = await Promise.all(
      [
        '019abb54-1234-7000-8000-0123456789ab',
        '019abb54-5678-7000-8000-0123456789ab'
      ].map(traceId =>
        cacheKey({
          request: new Request(url, {
            headers: {
              ...(token && { Authorization: `Bearer ${token}` }),
              'X-Trace-Id': traceId
            }
          })
        })
      )
    );
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).not.toContain('019abb54');
  }
);

it.each([
  ['cavers/7', 'reload', false],
  ['cavers/7', 'default', true],
  ['organizations/7', 'reload', true]
])(
  'handles cached %s with cache mode %s',
  async (path, cache, shouldUseCache) => {
    const match = runInNewContext(`(${cachedProfileResponse.toString()})`, {
      globalThis: { URL }
    });
    const request = new Request(`https://api.example.org/api/v1/${path}`, {
      cache
    });
    const cachedResponse = new Response('{}');
    expect(await match({ event: { request }, cachedResponse })).toBe(
      shouldUseCache ? cachedResponse : null
    );
  }
);
