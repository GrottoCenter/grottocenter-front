import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Crawl posture guard.
 *
 * The SPA is deliberately kept out of search indexes. Crawlable pages come
 * from the API's generated bot surface, built from a disclosure whitelist; the
 * SPA renders whatever the API returns (including coordinates), so opening it
 * to crawlers would bypass those gates.
 *
 * Two files carry the block: `index.html` (robots meta, the fail-safe for any
 * crawler the edge Worker does not recognise) and `public/robots.txt`.
 *
 * Encodes: the block is a decision, not a default; loosening it must be a
 * visible, reviewed change to this test as well.
 * Covers: robots / crawler-specific metas, every robots.txt group (each must
 * keep `Disallow: /`, and a `User-agent: *` group must exist), and the
 * allow-list of hubs and sitemap files.
 * See https://github.com/GrottoCenter/grottocenter-front/issues/1500
 */

const WEB_APP_ROOT = resolve(fileURLToPath(import.meta.url), '../..');

// The only `Allow` lines robots.txt may contain: the prefixes where the edge
// Worker serves a generated page, added one entity type per stage
// (organizations, massifs, caves, then the country and region hubs;
// GrottoCenter/grottocenter-api#1888 and #1935). The test compares the text of
// each line exactly, but crawlers apply `Allow` as a path PREFIX, so each line
// also reaches everything beneath it (`/ui/caves/` covers every cave detail
// page; `/ui/countries` covers `/ui/countries/FR/entrances`). That reach is
// intended: the edge Worker serves a generated page to verified crawlers at
// those addresses, and anything it does not serve falls back to the SPA shell,
// which stays `noindex`. Entrances, persons and the rest of `/ui/` stay
// disallowed.
const ALLOWED_PATHS = [
  '/ui/caves/',
  '/ui/massifs/',
  '/ui/organizations/',
  '/ui/countries'
];

// The sitemap files sit at the site root, outside `/ui/`, so `Disallow: /`
// blocks them too (Search Console: "blocked by robots.txt"). They are served by
// the edge Worker to everyone: `/sitemap.xml` (the index) and the shards
// `/sitemap-<type>-<n>.xml.gz`. Allowed from the first stage that has one.
const SITEMAP_ALLOWS = ['/sitemap.xml', '/sitemap-'];

const ISSUE_URL =
  'https://github.com/GrottoCenter/grottocenter-front/issues/1500';
const DELIBERATE = `The SPA crawl block is deliberate, see ${ISSUE_URL}.`;

const readWebAppFile = relativePath =>
  readFileSync(resolve(WEB_APP_ROOT, relativePath), 'utf8');

// Every meta addressed to robots or to a named crawler (`robots`, `googlebot`,
// `bingbot`, ...), as { name, content }.
const getCrawlerMetas = html =>
  (html.match(/<meta\b[^>]*>/gi) || [])
    .map(tag => ({
      name: (tag.match(/\bname\s*=\s*["']([^"']*)["']/i) || [])[1],
      content: (tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i) || [])[1] || ''
    }))
    .filter(({ name }) => name && /^robots$|bot/i.test(name));

const metaHasNoindex = ({ content }) =>
  content
    .toLowerCase()
    .split(',')
    .map(directive => directive.trim())
    .includes('noindex');

// A crawler obeys only the most specific meta addressed to it, so the generic
// `robots` meta must exist and every crawler-specific one must say noindex too.
const hasNoindex = html => {
  const metas = getCrawlerMetas(html);
  return (
    metas.some(({ name }) => name.toLowerCase() === 'robots') &&
    metas.every(metaHasNoindex)
  );
};

// Returns every group as { agents, rules }. Consecutive User-agent lines share
// one group, as in the robots.txt spec. A crawler obeys only the most specific
// group naming it and ignores `*` then, so every group is checked, not just `*`.
const getGroups = robotsTxt => {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  robotsTxt.split(/\r?\n/).forEach(rawLine => {
    const line = rawLine.replace(/#.*$/, '').trim();
    const separator = line.indexOf(':');
    if (separator === -1) return;
    const field = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (field === 'user-agent') {
      if (!lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value);
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (current && (field === 'allow' || field === 'disallow')) {
        current.rules.push({ field, value });
      }
    }
  });
  return groups;
};

const hasWildcardGroup = robotsTxt =>
  getGroups(robotsTxt).some(({ agents }) => agents.includes('*'));

// Groups that do not disallow the whole site.
const getGroupsWithoutRootDisallow = robotsTxt =>
  getGroups(robotsTxt).filter(
    ({ rules }) =>
      !rules.some(({ field, value }) => field === 'disallow' && value === '/')
  );

const getUnexpectedAllows = robotsTxt =>
  getGroups(robotsTxt)
    .flatMap(({ rules }) => rules)
    .filter(({ field }) => field === 'allow')
    .map(({ value }) => value)
    .filter(value => ![...ALLOWED_PATHS, ...SITEMAP_ALLOWS].includes(value));

const hasRootDisallow = robotsTxt =>
  hasWildcardGroup(robotsTxt) &&
  getGroupsWithoutRootDisallow(robotsTxt).length === 0;

// Fallback exclusions the service worker serves itself (precached or runtime
// cached static files). Every other `navigationFallback.exclude` entry
// (public/staticwebapp.config.json) is answered by the edge Worker or the
// static hosting, so the service worker's `navigateFallbackDenylist`
// (vite.config.mjs) must deny it to the app shell. A new exclusion fails the
// check until it is denied or added here on purpose.
const SERVED_BY_SW = ['/images/*', '/assets/*', '/sw.js'];

// How an exclude entry reads in vite.config.mjs, after `escapeRegex(base)}`:
// the leading slash is the base, a trailing `/*` or `*` is a prefix match, and
// a dot is escaped (`\\.` in the source text).
const denylistSourceOf = path =>
  path
    .slice(1)
    .replace(/\/?\*$/, '')
    .replace(/\./g, '\\\\.');

const getMissingDenylistEntries = (staticWebAppConfig, viteConfigSource) =>
  JSON.parse(staticWebAppConfig)
    .navigationFallback.exclude.filter(path => !SERVED_BY_SW.includes(path))
    .filter(
      path =>
        !viteConfigSource.includes(
          `escapeRegex(base)}${denylistSourceOf(path)}`
        )
    );

// Denylist entries that have no `navigationFallback.exclude` twin: calls to
// the API are not static-hosting exclusions, but the service worker must still
// not answer them with the app shell.
const DENIED_WITHOUT_EXCLUSION = ['api'];

// The reverse of getMissingDenylistEntries: a `navigateFallbackDenylist` entry
// in vite.config.mjs that no exclusion asks for (typically left behind when an
// exclusion is removed). Only the denylist array is read, because
// `escapeRegex(base)` is used elsewhere in that file.
const getStaleDenylistEntries = (staticWebAppConfig, viteConfigSource) => {
  const denylist = /navigateFallbackDenylist:\s*\[([^\]]*)\]/.exec(
    viteConfigSource
  );
  if (!denylist) return ['navigateFallbackDenylist not found'];
  const expected = [
    ...JSON.parse(staticWebAppConfig)
      .navigationFallback.exclude.filter(path => !SERVED_BY_SW.includes(path))
      .map(denylistSourceOf),
    ...DENIED_WITHOUT_EXCLUSION
  ];
  return [...denylist[1].matchAll(/escapeRegex\(base\)\}([^`(]*)/g)]
    .map(([, entry]) => entry)
    .filter(entry => !expected.includes(entry));
};

describe('crawl posture: the SPA stays blocked', () => {
  it(`keeps noindex in the robots meta of index.html. ${DELIBERATE}`, () => {
    expect(hasNoindex(readWebAppFile('index.html'))).toBe(true);
  });

  it(`keeps "Disallow: /" in every group, including User-agent: *. ${DELIBERATE}`, () => {
    expect(hasRootDisallow(readWebAppFile('public/robots.txt'))).toBe(true);
  });

  it(`allows nothing beyond the generated hubs and the sitemaps. ${DELIBERATE}`, () => {
    expect(getUnexpectedAllows(readWebAppFile('public/robots.txt'))).toEqual(
      []
    );
  });
});

/**
 * Negative cases: prove the checks above can actually fail, so the guard is
 * not vacuously green.
 */
describe('crawl posture: the guard detects loosening', () => {
  const meta = content =>
    `<head><meta name="robots" content="${content}" /></head>`;

  it('rejects index, follow', () => {
    expect(hasNoindex(meta('index, follow'))).toBe(false);
  });

  it('rejects a missing robots meta', () => {
    expect(
      hasNoindex('<head><meta name="viewport" content="x" /></head>')
    ).toBe(false);
  });

  it('rejects "noindex" appearing only inside another directive', () => {
    expect(hasNoindex(meta('notnoindexed'))).toBe(false);
  });

  it('accepts noindex among other directives, whatever the order or case', () => {
    expect(hasNoindex(meta('NoFollow, NOINDEX'))).toBe(true);
  });

  it('rejects a removed Disallow: /', () => {
    expect(hasRootDisallow('User-agent: *\nDisallow:\n')).toBe(false);
  });

  it('rejects a Disallow: / that belongs to another user agent', () => {
    expect(
      hasRootDisallow('User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\n')
    ).toBe(false);
  });

  it('rejects a named group that allows everything, even if * disallows', () => {
    const robots =
      'User-agent: Googlebot\nAllow: /\n\nUser-agent: *\nDisallow: /\n';
    expect(hasRootDisallow(robots)).toBe(false);
    expect(getUnexpectedAllows(robots)).toEqual(['/']);
  });

  it('rejects a named group with an empty Disallow, even if * disallows', () => {
    expect(
      hasRootDisallow(
        'User-agent: Googlebot\nDisallow:\n\nUser-agent: *\nDisallow: /\n'
      )
    ).toBe(false);
  });

  it('rejects a robots.txt with no User-agent: * group', () => {
    expect(hasRootDisallow('User-agent: Googlebot\nDisallow: /\n')).toBe(false);
  });

  it('flags hub allows placed in a named group the same way', () => {
    expect(
      getUnexpectedAllows(
        'User-agent: Bingbot\nDisallow: /\nAllow: /ui/entrances/\n'
      )
    ).toEqual(['/ui/entrances/']);
  });

  it('rejects a crawler-specific meta that allows indexing', () => {
    expect(
      hasNoindex(
        `${meta('noindex, nofollow')}<meta name="googlebot" content="index" />`
      )
    ).toBe(false);
  });

  it('accepts crawler-specific metas that also say noindex', () => {
    expect(
      hasNoindex(
        `${meta('noindex, nofollow')}<meta name="googlebot" content="noindex" />`
      )
    ).toBe(true);
  });

  it('ignores unrelated metas such as viewport', () => {
    expect(
      hasNoindex(`${meta('noindex')}<meta name="viewport" content="width=1" />`)
    ).toBe(true);
  });

  it('accepts a Disallow: / shared by grouped user agents', () => {
    expect(
      hasRootDisallow('User-agent: Bingbot\nUser-agent: *\nDisallow: /\n')
    ).toBe(true);
  });

  it('flags an Allow outside the hub list', () => {
    const robots = [
      'User-agent: *',
      'Disallow: /',
      'Allow: /ui/caves/',
      'Allow: /ui/entrances/',
      'Allow: /ui/countries/FR/entrances',
      'Allow: /'
    ].join('\n');
    expect(getUnexpectedAllows(robots)).toEqual([
      '/ui/entrances/',
      '/ui/countries/FR/entrances',
      '/'
    ]);
  });

  it('accepts exactly the four hub allows and the sitemap allows', () => {
    const robots = `User-agent: *\nDisallow: /\n${[
      ...ALLOWED_PATHS,
      ...SITEMAP_ALLOWS
    ]
      .map(path => `Allow: ${path}`)
      .join('\n')}\nSitemap: https://grottocenter.org/sitemap.xml\n`;
    expect(getUnexpectedAllows(robots)).toEqual([]);
    expect(hasRootDisallow(robots)).toBe(true);
  });

  it('flags a widened sitemap allow', () => {
    expect(
      getUnexpectedAllows(
        'User-agent: *\nDisallow: /\nAllow: /sitemap\nAllow: /sitemap-\n'
      )
    ).toEqual(['/sitemap']);
  });

  it('ignores comments when reading rules', () => {
    expect(
      getUnexpectedAllows('User-agent: *\n# Allow: /ui/entrances/\nDisallow: /')
    ).toEqual([]);
  });
});

describe('crawl posture: the service worker does not shadow the edge', () => {
  // One denylist line as it reads in vite.config.mjs.
  const denylistLine = entry =>
    `new RegExp(\`^\${escapeRegex(base)}${entry}\`)`;

  const staticWebAppConfig = () =>
    readWebAppFile('public/staticwebapp.config.json');

  it('denies in the service worker every edge-answered fallback exclusion', () => {
    expect(
      getMissingDenylistEntries(
        staticWebAppConfig(),
        readWebAppFile('vite.config.mjs')
      )
    ).toEqual([]);
  });

  it('detects an exclusion the service worker does not deny', () => {
    const withoutShards = readWebAppFile('vite.config.mjs')
      .split('\n')
      .filter(line => !line.includes('}sitemap-`'))
      .join('\n');
    expect(
      getMissingDenylistEntries(staticWebAppConfig(), withoutShards)
    ).toEqual(['/sitemap-*']);
  });

  it('denies in the service worker nothing that no exclusion asks for', () => {
    expect(
      getStaleDenylistEntries(
        staticWebAppConfig(),
        readWebAppFile('vite.config.mjs')
      )
    ).toEqual([]);
  });

  it('detects a denylist entry left behind by a removed exclusion', () => {
    const withStaleEntry = readWebAppFile('vite.config.mjs').replace(
      'sitemap-`)',
      `sitemap-\`),\n            ${denylistLine('sitemaps/')}`
    );
    expect(
      getStaleDenylistEntries(staticWebAppConfig(), withStaleEntry)
    ).toEqual(['sitemaps/']);
  });

  it('detects a denylist entry when its exclusion is removed', () => {
    const config = JSON.stringify({
      navigationFallback: {
        exclude: ['/.well-known/*', '/robots.txt', '/sitemap.xml']
      }
    });
    expect(
      getStaleDenylistEntries(config, readWebAppFile('vite.config.mjs'))
    ).toEqual(['sitemap-']);
  });

  it('does not read escapeRegex(base) outside the denylist', () => {
    const source =
      `const re = path => new RegExp(\`\${escapeRegex(base)}\${path}\`);\n` +
      `navigateFallbackDenylist: [${denylistLine('api')}]`;
    expect(
      getStaleDenylistEntries('{"navigationFallback":{"exclude":[]}}', source)
    ).toEqual([]);
  });

  it('fails when the denylist cannot be found', () => {
    expect(
      getStaleDenylistEntries(staticWebAppConfig(), 'export default {}')
    ).toEqual(['navigateFallbackDenylist not found']);
  });

  it('ignores the static files the service worker serves itself', () => {
    const config = JSON.stringify({
      navigationFallback: { exclude: SERVED_BY_SW }
    });
    expect(getMissingDenylistEntries(config, '')).toEqual([]);
  });

  it('flags a new exclusion under any prefix until it is denied', () => {
    const config = JSON.stringify({
      navigationFallback: {
        exclude: ['/images/*', '/feeds/*', '/.well-known/*']
      }
    });
    expect(
      getMissingDenylistEntries(config, readWebAppFile('vite.config.mjs'))
    ).toEqual(['/feeds/*']);
  });
});
