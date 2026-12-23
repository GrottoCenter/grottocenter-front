# Testing Grottocenter

Choose the lowest level that can reproduce the failure. For a new page or
feature, identify what the user must be able to do and what could break.

| What could break?                            | Where to test it                          | Example                                                                                           |
| -------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| A rule or transformation                     | Vitest unit test beside the source        | Numeric boundaries, permission rules, PDF model construction                                      |
| Components interacting with state or the API | Vitest + React Testing Library in jsdom   | Submit a form, correct a validation error, retain a draft after a rejected request                |
| A critical journey or browser behavior       | Cypress in `packages/web-app/cypress/e2e` | Navigate between entities, swipe a drawer, interact with Leaflet, download a PDF through a worker |

Use [renderWithProviders](../packages/web-app/src/test/renderWithProviders.jsx)
for integration tests that need the app providers. Exercise the real components
and mock external requests. Cover role and response combinations here when
they change the same interaction.

In Cypress, keep each test independent. Register `cy.mockApiCatchAll()` before
specific intercepts, use `data-testid` selectors and wait for an observable
result. Repeat a journey at another viewport only when the layout or interaction
introduces a distinct risk. Keep real browser regressions such as the partial
swipe in `mobile-side-menu.cy.js`.

## Migrate incrementally

When touching a feature, review its overlapping cases. For example, the
moderation queue's response matrix can be exercised through the component
while Cypress checks the complete moderation journey and compact layout.
For PDF export, keep real downloads and worker integration in Cypress and
exercise document transformations in Vitest.

1. Identify the assertions that can move and the browser guarantees to keep.
2. Add the narrower test first. Reproduce the regression or temporarily break
   the behavior to verify the replacement fails, then restore it and rerun.
3. Remove only equivalent cases. Run the affected Vitest and Cypress files
   and describe the coverage change in the PR.

## Run locally

Run commands from the repository root. `yarn test` runs Vitest once. The CI
`unit` job uses `--pool=vmThreads` to isolate files in VM contexts within
shared workers. This can use more memory than the local default.

```sh
yarn test Publication.test.jsx
yarn test --pool=vmThreads
# Diagnose an intermittent failure by repeating a selected file
yarn test Publication.test.jsx --pool=vmThreads --repeats=20
```

CI reports failures in the console, annotations and job summary. Repeats
are opt-in diagnostics. Required checks run without retries or repeats.

For Cypress, build with an unused local API address to keep unmocked requests
away from production. E2E mode disables the service worker so browser stubs
survive navigation.

```sh
yarn cross-env VITE_API_URL=http://127.0.0.1:9999 yarn build --mode e2e
yarn preview --port 3000 --strictPort
```

In another terminal, run `yarn e2e:open` or select a browser and spec.
The workspace command resolves paths from `packages/web-app`.

```sh
yarn e2e:run --browser chrome --spec cypress/e2e/signup.cy.js
yarn e2e:run --browser firefox --spec cypress/e2e/signup.cy.js
```

## How CI splits the suite

The [Test workflow](../.github/workflows/test.yml) shares one build across
eight Chrome and eight Firefox jobs. Every PR runs the full suite on both
browsers. A new run cancels an older run for the same PR. Pushes to `develop`
and manual runs stay independent.

- [Shard planning](../scripts/e2e/shards.js) discovers `*.cy.{js,jsx,ts,tsx}`
  recursively. It assigns the longest estimated specs first to the lightest
  group. File size supplies a default for new files. A few measured durations
  account for outliers, including PDF export on Firefox.
- [Execution](../scripts/e2e/run.js) starts Cypress once per Chrome group.
  Firefox reuses the installation and preview server but starts a process per
  file to avoid reconnect failures. A failed file keeps the job red while
  subsequent files run. Download the failed job's screenshot artifact to debug.

Run `node scripts/e2e/shards.js` to inspect the matrix and
`node --test scripts/e2e/shards.test.js` to verify it. If one job consistently
finishes late, compare several successful runs, including startup time, before
adjusting estimates. Check both elapsed time and total runner minutes.
