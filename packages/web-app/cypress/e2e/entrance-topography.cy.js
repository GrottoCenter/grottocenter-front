describe('Topographies on the entrance documents tab', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          documents: [],
          caveDocuments: [
            {
              id: 91,
              title: 'Survey with plan and profile on one sheet',
              type: 'Topographic Drawing',
              files: [
                {
                  id: 92,
                  fileName: 'Survey.png',
                  completePath: '/images/caves/topo.jpg',
                  thumbnails: { medium: '/images/caves/topo.jpg' }
                }
              ]
            }
          ],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
  });

  it('opens the whole original and restores the zoom when reopened on mobile', () => {
    cy.viewport(390, 844);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.contains('Linked to the cave');
    cy.get('#documents button[aria-label="Survey.png"]').click();
    cy.get('[data-topography-viewer]')
      .should('be.visible')
      .find('[role="combobox"]')
      .should('not.exist');
    cy.get('[data-testid="topography-map"] .leaflet-image-layer')
      .invoke('width')
      .then(initialWidth => {
        cy.get('button[aria-label="Zoom in"]').click();
        cy.get('[data-testid="topography-map"] .leaflet-image-layer').should(
          $image => expect($image.width()).to.be.greaterThan(initialWidth)
        );
        cy.get('[data-topography-viewer] button[aria-label="close"]').click();
        cy.get('#documents button[aria-label="Survey.png"]').click();
        cy.get('[data-testid="topography-map"] .leaflet-image-layer').should(
          $image => expect($image.width()).to.be.greaterThan(initialWidth)
        );
        cy.contains('button', 'Fit drawing').click();
        cy.get('[data-testid="topography-map"] .leaflet-image-layer').should(
          $image => expect($image.width()).to.be.closeTo(initialWidth, 1)
        );
      });
    cy.get('[data-topography-viewer] button[aria-label="Download"]').should(
      'be.enabled'
    );
  });

  it('switches between the original files from the compact toolbar', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          documents: [
            {
              id: 91,
              title: 'Survey',
              type: 'Topographic Drawing',
              files: ['topo', 'gours'].map((name, index) => ({
                id: index + 1,
                fileName: `Survey - ${name}.jpg`,
                completePath: `/images/caves/${name}.jpg`,
                thumbnails: { medium: `/images/caves/${name}.jpg` }
              }))
            }
          ],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
    cy.viewport(320, 720);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('#documents button[aria-label="Survey - topo.jpg"]').click();
    cy.get(
      '[data-topography-viewer] button[aria-label="Previous image"]'
    ).should('be.disabled');
    cy.get('[data-topography-viewer] button[aria-label="Next image"]').click();
    cy.get(
      '[data-testid="topography-map"] img[alt="Survey - gours.jpg"]'
    ).should('be.visible');
    cy.get(
      '[data-topography-viewer] button[aria-label="Previous image"]'
    ).click();
    cy.get(
      '[data-testid="topography-map"] img[alt="Survey - topo.jpg"]'
    ).should('be.visible');
  });
});
