const deletedArticle = {
  id: 13,
  type: 'Article',
  title: 'Deleted article',
  isDeleted: true
};

const mockEntity = (route, documents) => {
  cy.disableServiceWorker();
  cy.mockApiCatchAll();
  cy.intercept(
    { method: 'GET', pathname: `/api/v1/${route}/42` },
    {
      body: {
        id: 42,
        name: 'Test',
        label: 'Test',
        entrances: [],
        massifs: [],
        descriptions: [],
        documents
      }
    }
  );
};

describe('Document galleries on networks, massifs and points', () => {
  ['caves', 'massifs', 'points'].forEach(route => {
    it(`links the caption to the media document on ${route}`, () => {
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
      mockEntity(route, [...documents, deletedArticle]);
      cy.viewport(390, 844);
      cy.visit(`/${route}/42?tab=documents`, {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('[data-testid="page-tab-badge-documents"]').should(
        'have.text',
        '3'
      );
      cy.contains('#documents article', 'Deleted article').should('not.exist');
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
      cy.swipeLightbox('next');
      cy.get('[data-testid="lightbox-caption"] a')
        .should('have.text', 'Document 1')
        .click();
      cy.location('pathname').should('eq', '/ui/documents/11');
    });

    it(`disables the anonymous documents tab on ${route} with only deleted documents`, () => {
      mockEntity(route, [deletedArticle]);
      cy.visit(`/${route}/42`);
      cy.get('[data-testid="page-tab-documents"]').should('be.disabled');
    });
  });
});
