const { globSync, statSync } = require('node:fs');
const { basename } = require('node:path');

const SHARDS = 8;

// Rounded seconds for expensive specs from Actions run 51139769124.
// Most files take roughly 1.3 s/KiB. Firefox PDF downloads are unusually slow.
// Each Firefox restart added 5.8 s on average in Actions run 51376685719.
const estimate = (spec, browser) => {
  const isFirefox = browser === 'firefox';
  const seconds = {
    'entrance-featured-image.cy.js': 90,
    'document-moderation.cy.js': 60,
    'deleted-entities.cy.js': 50,
    'document-model-preview.cy.js': 45,
    'points.cy.js': 45,
    'entrance-pdf-export.cy.js': isFirefox ? 270 : 40
  };
  const duration =
    seconds[basename(spec)] ?? Math.ceil((statSync(spec).size * 1.3) / 1024);
  return Math.max(1, duration) + (isFirefox ? 6 : 0);
};

const createMatrix = specs => {
  if (!specs.length) throw new Error('No Cypress specs found');

  return ['chrome', 'firefox'].flatMap(browser => {
    const groups = Array.from(
      { length: Math.min(SHARDS, specs.length) },
      () => ({
        seconds: 0,
        specs: []
      })
    );

    // Assign the longest remaining file to the lightest shard.
    specs
      .map(spec => ({ spec, seconds: estimate(spec, browser) }))
      .sort((a, b) => b.seconds - a.seconds)
      .forEach(({ spec, seconds }) => {
        const group = groups.reduce((a, b) => (a.seconds <= b.seconds ? a : b));
        group.specs.push(spec);
        group.seconds += seconds;
      });

    return groups.map((group, index) => ({
      browser,
      shard: index + 1,
      specs: group.specs
    }));
  });
};

const discoverSpecs = () =>
  globSync('packages/web-app/cypress/e2e/**/*.cy.{js,jsx,ts,tsx}')
    .map(spec => spec.replaceAll('\\', '/'))
    .sort();

if (require.main === module) {
  process.stdout.write(JSON.stringify(createMatrix(discoverSpecs())));
}

module.exports = { createMatrix, discoverSpecs };
