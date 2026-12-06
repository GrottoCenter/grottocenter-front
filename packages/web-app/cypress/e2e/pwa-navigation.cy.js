const previousPageButton = '[data-testid="previous-page-button"]';
const breadcrumbs = 'main nav[aria-label="Navigation"]';

const launchInstalled = win => {
  const matchMedia = win.matchMedia.bind(win);
  cy.stub(win, 'matchMedia').callsFake(query =>
    query === '(display-mode: standalone)'
      ? { matches: true }
      : matchMedia(query)
  );
};

describe('PWA navigation and detail breadcrumbs', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/countries/US' },
      { body: { id: 'US', nativeName: 'United States' } }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/countries/US/regions/TN' },
      { body: { id: 'TN', name: 'Tennessee' } }
    );
  });

  it('returns to the previous route independently of the country breadcrumb', () => {
    cy.viewport(320, 720);
    cy.visit('/countries/US/regions/TN', { onBeforeLoad: launchInstalled });
    cy.contains('h1', 'Tennessee').should('be.visible');
    cy.get(previousPageButton).should('not.exist');
    cy.get(breadcrumbs).find('a[href="/ui/countries"]').should('be.visible');
    cy.get(breadcrumbs).contains('a', 'United States').click();

    cy.location('pathname').should('eq', '/ui/countries/US');
    cy.get(breadcrumbs).find('a[href="/ui/countries"]').should('be.visible');
    cy.get(previousPageButton).should('be.visible');
    cy.get('button[aria-label="Search"]').click();
    cy.get(previousPageButton).should('not.exist');
    cy.get('button[aria-label="Close"]').click();
    cy.get(previousPageButton).click();

    cy.location('pathname').should('eq', '/ui/countries/US/regions/TN');
    cy.get(previousPageButton).should('not.exist');
    cy.go('forward');
    cy.location('pathname').should('eq', '/ui/countries/US');
    cy.get(previousPageButton).should('be.visible');
  });

  it('supports installed windows without the Navigation API', () => {
    cy.viewport(1280, 900);
    cy.visit('/countries/US/regions/TN', {
      onBeforeLoad: win => {
        Object.defineProperty(win.navigator, 'standalone', { value: true });
        Object.defineProperty(win, 'navigation', { value: undefined });
      }
    });
    cy.get(previousPageButton).should('not.exist');
    cy.get(breadcrumbs).find('a[href="/ui/countries/US"]').click();
    cy.get(previousPageButton).click();
    cy.location('pathname').should('eq', '/ui/countries/US/regions/TN');
    cy.get(previousPageButton).should('not.exist');
  });

  it('fits all toolbar controls at 320px when signed in offline', () => {
    cy.viewport(320, 720);
    cy.loginAs();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/account' },
      { body: { id: 1, nickname: 'TestCaver', language: 'eng' } }
    );
    cy.visit('/countries/US/regions/TN', { onBeforeLoad: launchInstalled });
    cy.get(breadcrumbs).find('a[href="/ui/countries/US"]').click();
    cy.window().then(win => {
      Object.defineProperty(win.navigator, 'onLine', { value: false });
      win.dispatchEvent(new win.Event('offline'));
    });
    const checkToolbar = minWidth => {
      cy.get(previousPageButton)
        .closest('header')
        .should(([header]) => {
          const { left, right } = header.getBoundingClientRect();
          const viewportRight =
            header.ownerDocument.documentElement.clientWidth;
          const controls = header.querySelectorAll(
            '[data-app-bar-controls] > :is(button, a[href])'
          );
          expect(controls.length).to.equal(7);
          controls.forEach(control => {
            const bounds = control.getBoundingClientRect();
            expect(bounds.width).to.be.at.least(minWidth);
            expect(bounds.height).to.be.at.least(44);
            expect(bounds.left).to.be.at.least(left);
            expect(bounds.right).to.be.at.most(Math.min(right, viewportRight));
          });
        });
    };

    checkToolbar(42);
    cy.document().then(doc => {
      doc.documentElement.style.setProperty('scrollbar-width', 'none');
    });
    // Reserve the width of a classic scrollbar even on overlay-scrollbar systems.
    cy.viewport(305, 720);
    checkToolbar(42);
    cy.viewport(320, 720);
    checkToolbar(44);
  });

  it('keeps the previous page button out of a regular browser tab', () => {
    cy.visit('/countries/US/regions/TN');
    cy.get(breadcrumbs).find('a[href="/ui/countries/US"]').click();
    cy.location('pathname').should('eq', '/ui/countries/US');
    cy.get(previousPageButton).should('not.exist');
  });

  it('links directly opened revision history to its source page', () => {
    const source = '/ui/documents/42?tab=documents';
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/42' },
      { body: { id: 42, title: 'Cave survey' } }
    );
    cy.visit(`/documents/42/snapshots?backTo=${encodeURIComponent(source)}`, {
      onBeforeLoad: launchInstalled
    });
    cy.get(previousPageButton).should('not.exist');
    cy.get(breadcrumbs)
      .contains('a', 'Cave survey')
      .should('have.attr', 'href', source);
  });
});
