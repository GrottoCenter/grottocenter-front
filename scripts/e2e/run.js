const { spawnSync } = require('node:child_process');

const runShard = (browser, specs, run) => {
  if (!browser || !Array.isArray(specs) || !specs.length) {
    throw new Error('A browser and at least one Cypress spec are required');
  }

  // Firefox can fail to reconnect between specs in the same Cypress process.
  const batches = browser === 'firefox' ? specs : [specs.join(',')];
  let exitCode = 0;
  batches.forEach((spec, index) => {
    // Cypress clears its screenshots folder on startup. Keep earlier failures.
    const status = run([
      'run',
      '--project',
      'packages/web-app',
      '--browser',
      browser,
      '--spec',
      spec,
      '--config',
      `screenshotsFolder=cypress/screenshots/run-${index + 1}`,
      '--posix-exit-codes'
    ]);
    if (status !== 0) exitCode = 1;
  });
  return exitCode;
};

if (require.main === module) {
  const { E2E_BROWSER, E2E_SPECS } = process.env;
  if (!E2E_BROWSER || !E2E_SPECS) {
    console.error(
      'Set E2E_BROWSER and E2E_SPECS (a JSON array of spec paths).'
    );
    process.exit(1);
  }

  const cli = require.resolve('cypress/bin', { paths: ['packages/web-app'] });
  process.exitCode = runShard(E2E_BROWSER, JSON.parse(E2E_SPECS), args => {
    const result = spawnSync(process.execPath, [cli, ...args], {
      stdio: 'inherit'
    });
    if (result.error) console.error(result.error);
    return result.status;
  });
}

module.exports = { runShard };
