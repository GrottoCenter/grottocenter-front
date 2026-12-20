describe('Document galleries on networks and massifs', () => {
  ['caves', 'massifs'].forEach(route => {
    it(`links the caption to the media document on ${route}`, () => {
      cy.disableServiceWorker();
      cy.mockApiCatchAll();
      const documents = ['Image', 'Still Image', 'Article'].map(
        (type, index) => ({
          id: index + 10,
          title: `Document ${index}`,
          type,
          files: [
            {
              id: index + 20,
              fileName: `Picture-${index}.jpg`,
              completePath: '/images/caves/gours.jpg'
            }
          ]
        })
      );
      cy.intercept(
        { method: 'GET', pathname: `/api/v1/${route}/42` },
        {
          body: {
            id: 42,
            name: 'Test',
            entrances: [],
            massifs: [],
            descriptions: [],
            documents
          }
        }
      );
      cy.viewport(390, 844);
      cy.visit(`/${route}/42?tab=documents`, {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('[data-testid="document-gallery"] button').should(
        'have.length',
        2
      );
      cy.contains('#documents article a', 'Document 2').should(
        'have.attr',
        'href',
        '/ui/documents/12'
      );
      cy.get('#documents article [aria-label="File available"]').should(
        'be.visible'
      );
      cy.get('#documents img[alt="Picture-2.jpg"]').should('not.exist');
      cy.get('[data-testid="document-gallery"] button').first().click();
      cy.get('[data-testid="lightbox-caption"] a')
        .should('have.text', 'Document 0')
        .and('have.attr', 'href', '/ui/documents/10');
      cy.get('button[aria-label="Next image"]').filter(':visible').click();
      cy.get('[data-testid="lightbox-caption"] a')
        .should('have.text', 'Document 1')
        .click();
      cy.location('pathname').should('eq', '/ui/documents/11');
    });
  });
});
