const visitEntrance = (overrides = {}) => {
  cy.disableServiceWorker();
  cy.mockApiCatchAll();
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/languages' },
    { body: [{ id: 'eng', refName: 'English' }] }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/geoloc/entrances' },
    { body: [] }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/entrances/1' },
    {
      body: {
        id: 1,
        name: 'Test entrance',
        language: 'eng',
        country: 'FR',
        latitude: 48.63606,
        longitude: -1.51149,
        documents: [],
        comments: [],
        locations: [],
        descriptions: [],
        riggings: [],
        histories: [],
        cave: { id: 2, entrances: [{ id: 1 }] },
        ...overrides
      }
    }
  );
  cy.visit('/entrances/1');
  cy.get('[data-testid="entrance-location"]', { timeout: 20000 }).should(
    'be.visible'
  );
};

describe('Entrance map links', () => {
  it('links to the French entrance and marks its coordinates on cartes.gouv.fr', () => {
    visitEntrance();
    cy.get('[aria-label="Open on map"]').click();
    cy.contains('a', 'cartes.gouv.fr')
      .should('have.attr', 'target', '_blank')
      .and('have.attr', 'rel', 'noopener noreferrer')
      .and(
        'have.attr',
        'href',
        'https://cartes.gouv.fr/explorer-les-cartes/?c=-1.51149,48.63606&z=17&p=-1.51149,48.63606&permalink=yes'
      );
  });

  it('hides all map links when the entrance location is restricted', () => {
    visitEntrance({ isSensitive: true });
    cy.get('[aria-label="Open on map"]').should('not.exist');
  });
});
