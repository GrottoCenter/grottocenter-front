const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createMatrix, discoverSpecs } = require('./shards');
const { runShard } = require('./run');

test('every spec is assigned once per browser across eight nonempty shards', () => {
  const specs = discoverSpecs();
  const matrix = createMatrix(specs);
  assert.equal(matrix.length, 16);
  ['chrome', 'firefox'].forEach(browser => {
    const groups = matrix.filter(group => group.browser === browser);
    assert.equal(groups.length, 8);
    assert.ok(groups.every(group => group.specs.length));
    assert.deepEqual(groups.flatMap(group => group.specs).sort(), specs);
  });
});

test('empty discovery fails instead of producing a green workflow', () => {
  assert.throws(() => createMatrix([]), /No Cypress specs/);
});

const specs = ['one.cy.js', 'two.cy.js'];
const option = (args, name) => args[args.indexOf(name) + 1];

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
