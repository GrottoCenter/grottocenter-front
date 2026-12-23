const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { createMatrix, discoverSpecs } = require('./shards');
const { runShard } = require('./run');

test('small suites get one shard per spec, longest first for each browser', () => {
  const moderation = 'document-moderation.cy.js';
  const pdf = 'entrance-pdf-export.cy.js';
  const image = 'entrance-featured-image.cy.js';
  const matrix = createMatrix([moderation, pdf, image]);
  const groups = browser =>
    matrix.filter(group => group.browser === browser).map(group => group.specs);

  assert.deepEqual(groups('chrome'), [[image], [moderation], [pdf]]);
  assert.deepEqual(groups('firefox'), [[pdf], [image], [moderation]]);
});

test('every discovered spec is assigned once per browser to a nonempty shard', () => {
  const specs = discoverSpecs();
  const matrix = createMatrix(specs);
  const shardCount = Math.min(8, specs.length);
  assert.equal(matrix.length, 2 * shardCount);
  ['chrome', 'firefox'].forEach(browser => {
    const groups = matrix.filter(group => group.browser === browser);
    assert.equal(groups.length, shardCount);
    assert.ok(groups.every(group => group.specs.length));
    assert.deepEqual(groups.flatMap(group => group.specs).sort(), specs);
  });
});

test('empty discovery fails instead of producing a green workflow', () => {
  assert.throws(() => createMatrix([]), /No Cypress specs/);
});

const specs = ['one.cy.js', 'two.cy.js'];
const option = (args, name) => args[args.indexOf(name) + 1];

test('the runner names the required environment variables before loading Cypress', () => {
  const { status, stderr } = spawnSync(
    process.execPath,
    [require.resolve('./run')],
    {
      env: { ...process.env, E2E_BROWSER: 'firefox', E2E_SPECS: undefined },
      encoding: 'utf8'
    }
  );
  assert.equal(status, 1);
  assert.match(stderr, /E2E_BROWSER.*E2E_SPECS/);
});

test('Chrome receives its pinned executable and all assigned specs together', () => {
  const calls = [];
  const status = runShard('/bin/chrome', specs, args => {
    calls.push(args);
    return 0;
  });
  assert.equal(status, 0);
  assert.equal(calls.length, 1);
  assert.equal(option(calls[0], '--browser'), '/bin/chrome');
  assert.equal(option(calls[0], '--spec'), specs.join(','));
});

test('Firefox continues after failure and preserves the failed result and screenshots', () => {
  const calls = [];
  const status = runShard('firefox', specs, args => {
    calls.push(args);
    return calls.length === 1 ? 1 : 0;
  });
  assert.equal(status, 1);
  assert.deepEqual(
    calls.map(args => option(args, '--spec')),
    specs
  );
  assert.notEqual(option(calls[0], '--config'), option(calls[1], '--config'));
});
