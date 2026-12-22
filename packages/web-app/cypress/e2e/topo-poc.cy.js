describe('Doria interactive survey POC', () => {
  it('opens from home and keeps point and document changes local to the viewer', () => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept('GET', '**/*-systeme-doria.svg', {
      headers: { 'content-type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1607"/>'
    });
    cy.visit('/', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    const calls = [];
    cy.intercept('**/api/v1/**', req => {
      if (req.method !== 'GET' || /\/(points|files)\//.test(req.url)) {
        calls.push(req.url);
      }
      req.reply({ statusCode: 404 });
    });
    cy.get('a[href="/ui/topo"]').contains('POC').click();
    cy.location('pathname').should('equal', '/ui/topo');
    const notice = '[data-testid="topo-poc-notice"]';
    const map = '[data-testid="topography-map"]';
    const panel = '[data-testid="drawing-point-panel"]';
    const checkCounts = () =>
      cy.get(`${map} [data-testid="point-map-marker"]`).should(markers => {
        const counts = Array.from(markers, marker =>
          Number(
            marker.closest('[data-document-count]')?.dataset.documentCount ?? 0
          )
        );
        expect(counts.sort((a, b) => a - b)).to.deep.equal([
          0, 0, 1, 1, 1, 2, 2, 3, 4, 10
        ]);
      });
    cy.get(notice).should('contain.text', 'Fictional data');
    checkCounts();
    cy.get(map).rightclick('center', { force: true });
    cy.get('[data-testid="drawing-new"]').click();
    cy.get('[data-testid="drawing-point-label"]').type('Trial point');
    cy.get('[data-testid="save-drawing-point"]').click();
    cy.get(`${map} [aria-label="Trial point"]`).should('exist');
    cy.contains(`${panel} a`, /^New$/).click();
    cy.get('[role="dialog"]')
      .last()
      .within(() => {
        cy.get('input').first().type('Trial report');
        cy.contains('button', 'Associate').click();
      });
    cy.contains(`${panel} a`, 'Trial report').should('be.visible');
    cy.get(`${map} [aria-label="Trial point"]`).should(
      'have.attr',
      'data-document-count',
      '1'
    );
    cy.get(`${notice} button`).click();
    cy.get(`${map} [aria-label="Trial point"]`).should('not.exist');
    checkCounts();
    cy.then(() => expect(calls).to.be.empty);
  });
});
