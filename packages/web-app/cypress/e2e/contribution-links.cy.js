describe('Contribution links', () => {
  beforeEach(() => {
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          isDeleted: false,
          documents: [],
          massifs: [],
          locations: [],
          descriptions: [
            { id: 9, title: 'Lower gallery', body: 'A narrow passage.' }
          ],
          histories: [{ id: 18, body: 'First exploration.' }],
          comments: [],
          riggings: []
        }
      }
    );
    cy.viewport(390, 844);
    cy.visit('/entrances/42', {
      onBeforeLoad: win => {
        Object.defineProperty(win.navigator, 'clipboard', {
          value: { writeText: cy.stub().resolves().as('copy') }
        });
      }
    });
    cy.checkPageLoaded();
    cy.get('#description-9').should('be.visible');
  });

  it('copies a specific contribution from its menu, including untitled histories', () => {
    ['description-9', 'history-18'].forEach(anchor => {
      cy.get(`#${anchor}`)
        .closest('li')
        .find('button[aria-label="actions"]')
        .click();
      cy.get('[data-testid="action-copy-link"]').click();
      cy.location('hash').should('equal', `#${anchor}`);
      cy.url().then(url => {
        cy.get('@copy').should('have.been.calledWith', url);
      });
    });
  });

  it('copies both heading levels on a long press and keeps the section open', () => {
    cy.clock(Date.now(), ['Date']);
    ['description', 'description-9'].forEach(anchor => {
      const title = `[data-testid="anchor-title-${anchor}"]`;
      cy.get(title).trigger('touchstart', {
        touches: [{ clientX: 25, clientY: 100 }]
      });
      cy.tick(550);
      cy.get(title).trigger('touchend');
      cy.location('hash').should('equal', `#${anchor}`);
      cy.get('#description-9').should('be.visible');
    });
    cy.get('@copy').should('have.been.calledTwice');
  });
});
