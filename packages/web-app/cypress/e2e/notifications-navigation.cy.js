const notifier = { id: 2, nickname: 'Caver' };

const notifications = [
  {
    id: 21,
    dateInscription: '2026-01-01T10:00:00Z',
    notificationType: { name: 'CREATE' },
    notifier,
    entrance: { id: 17, name: 'First entrance' }
  },
  {
    id: 22,
    dateInscription: '2026-01-01T09:00:00Z',
    notificationType: { name: 'CREATE' },
    notifier,
    entrance: { id: 18, name: 'Second entrance' }
  }
];

describe('Notification result navigation', () => {
  beforeEach(() => {
    cy.viewport(1280, 850);
    cy.mockApiCatchAll();
    cy.intercept('GET', '**/api/v1/account', {
      id: 1,
      nickname: 'TestCaver',
      language: 'eng'
    });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/notifications' },
      { notifications }
    );
    cy.intercept('POST', '**/api/v1/notifications/21/read', {}).as('firstRead');
    cy.intercept('POST', '**/api/v1/notifications/22/read', {}).as(
      'secondRead'
    );
    cy.visitAuthenticated('/notifications');
    cy.get('[data-result-id="21"]', { timeout: 15000 }).should('be.visible');
  });

  it('marks notifications as read when opening table rows in either tab', () => {
    cy.window().then(win => cy.stub(win, 'open').as('openEntrance'));
    cy.get('[data-result-id="21"]')
      .contains('td', 'First entrance')
      .trigger('auxclick', { eventConstructor: 'MouseEvent', button: 1 });
    cy.get('@openEntrance').should(
      'have.been.calledOnceWithExactly',
      '/ui/entrances/17',
      '_blank'
    );
    cy.wait('@firstRead');
    cy.location('pathname').should('eq', '/ui/notifications');

    cy.get('[data-result-id="22"]').contains('td', 'Second entrance').click();
    cy.wait('@secondRead');
    cy.location('pathname').should('eq', '/ui/entrances/18');
    cy.get('@openEntrance').should('have.been.calledOnce');
  });

  it('marks notification cards as read and lets the browser handle their links', () => {
    cy.get('button[aria-label="Card view"]').click();
    cy.get('[data-result-id="21"] [data-result-link]').then(([link]) => {
      const { MouseEvent } = link.ownerDocument.defaultView;
      const middleClick = new MouseEvent('auxclick', {
        bubbles: true,
        cancelable: true,
        button: 1
      });
      expect(link.dispatchEvent(middleClick)).to.equal(true);
    });
    cy.wait('@firstRead');
    cy.location('pathname').should('eq', '/ui/notifications');

    cy.get('[data-result-id="22"] [data-result-link]')
      .should(([link]) => {
        expect(link.hasAttribute('target')).to.equal(false);
      })
      .click();
    cy.wait('@secondRead');
    cy.location('pathname').should('eq', '/ui/entrances/18');
  });
});
