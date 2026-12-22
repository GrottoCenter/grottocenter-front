describe('Doria interactive survey POC', () => {
  const map = '[data-testid="topography-map"]';
  const crosshair = '[data-testid="drawing-crosshair"]';
  const pointsButton = '[data-testid="drawing-points"]';
  const panel = '[data-testid="drawing-point-panel"]';
  const longPress = (x, y) =>
    cy.get(map).trigger('pointerdown', x, y, {
      eventConstructor: 'PointerEvent',
      pointerType: 'touch',
      isPrimary: true,
      force: true
    });

  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept('GET', '**/*-systeme-doria.svg', {
      headers: { 'content-type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1607"/>'
    });
  });

  it('loads the ten local points without an account update on a signed-in direct visit', () => {
    cy.loginAs();
    cy.intercept('**/api/v1/**', { statusCode: 404 }).as('backend');
    cy.visit('/topo');
    cy.get(pointsButton).should('contain.text', '10');
    cy.get(
      '[data-testid="topography-map"] [aria-label="Collecteur aval"]'
    ).click();
    cy.get(panel).should('contain.text', 'Au-delà du coude');
    cy.get('@backend.all').should('have.length', 0);
  });

  it('keeps the long-press location visible near the bottom right after zooming', () => {
    cy.viewport(390, 640);
    cy.visit('/topo');
    cy.get(pointsButton).should('be.visible');
    for (let i = 0; i < 3; i++) {
      cy.get('[data-testid="topography-zoom-in"]').click();
    }
    longPress(360, 550);
    cy.get(crosshair)
      .should('be.visible')
      .and(([target]) => {
        const rect = target.getBoundingClientRect();
        expect(rect.width).to.equal(20);
        expect(rect.height).to.equal(20);
        expect(rect.left + rect.width / 2).to.equal(360);
        expect(rect.top + rect.height / 2).to.equal(550);
      });
    cy.get('[role="menu"]').should(([menu]) => {
      const rect = menu.getBoundingClientRect();
      expect(rect.right).to.be.at.most(348);
      expect(rect.bottom).to.be.at.most(538);
    });
    cy.get('body').type('{esc}');
    cy.get(crosshair).should('not.exist');
    cy.get(panel).should('not.exist');
  });

  it('temporarily hides the mobile panel without moving the drawing or losing scroll', () => {
    cy.viewport(390, 844);
    cy.visit('/topo');
    cy.get(pointsButton).click();
    cy.get(panel).scrollTo('bottom');
    const pin = `${map} [aria-label="Creux Perrin"]`;
    cy.get(panel).then(([card]) => {
      const { scrollTop } = card;
      expect(scrollTop).to.be.greaterThan(0);
      cy.get(pin).then(([marker]) => {
        const before = marker.getBoundingClientRect();
        const checkPosition = () =>
          cy.get(pin).should(([current]) => {
            const rect = current.getBoundingClientRect();
            expect(rect.left).to.equal(before.left);
            expect(rect.top).to.equal(before.top);
          });
        longPress(70, 330);
        cy.get(crosshair).should('be.visible');
        cy.get(panel).should('not.be.visible');
        cy.get(pointsButton).should('have.attr', 'aria-expanded', 'false');
        checkPosition();
        cy.get('body').type('{esc}');
        cy.get(panel)
          .should('be.visible')
          .and('have.prop', 'scrollTop', scrollTop);
        cy.get(pointsButton).should('have.attr', 'aria-expanded', 'true');
        checkPosition();
      });
    });
    cy.get(map).rightclick(70, 330, { force: true });
    cy.get('[data-testid="drawing-new"]').click();
    cy.get('[data-testid="drawing-point-label"]').should('be.visible');
    cy.get(panel).should('not.be.visible');
    cy.get('body').type('{esc}');
    cy.get(panel).should('be.visible');
  });

  it('opens from home and keeps point and document changes local to the viewer', () => {
    cy.visit('/', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    const calls = [];
    cy.intercept('**/api/v1/**', req => {
      if (req.method !== 'GET' || /\/(points|files)\//.test(req.url)) {
        calls.push(req.url);
        req.reply({ statusCode: 404 });
      }
    });
    cy.get('a[href="/ui/topo"]').contains('POC').click();
    cy.location('pathname').should('equal', '/ui/topo');
    const notice = '[data-testid="topo-poc-notice"]';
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
    cy.get(pointsButton).click();
    cy.get(map).rightclick('center', { force: true });
    cy.get(crosshair).should('be.visible');
    cy.get(panel).should('be.visible');
    cy.get('[data-testid="drawing-new"]').click();
    cy.get(crosshair).should('not.exist');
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
