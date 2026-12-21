describe('Previewing a document before association', () => {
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
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/types' },
      {
        body: { documentTypes: [] }
      }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/subjects' },
      {
        body: { subjects: [] }
      }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      {
        body: { languages: [] }
      }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/licenses' },
      {
        body: { licenses: [] }
      }
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/advanced-search' },
      {
        body: {
          results: [
            {
              id: 7,
              type: 'Article',
              title: 'Preview document',
              description: 'Document to inspect before association',
              authors: []
            }
          ],
          totalResults: 1
        }
      }
    ).as('searchDocuments');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/7' },
      {
        body: {
          id: 7,
          title: 'Preview document',
          type: 'Article',
          files: [],
          authors: [],
          authorsOrganization: [],
          massifs: [],
          entrances: [],
          isDeleted: false,
          isValidated: true
        }
      }
    ).as('getDocument');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/7/children' },
      {
        body: { documents: [] }
      }
    );
  });

  it('opens the creation form for the current entrance from the mobile header', () => {
    cy.viewport(390, 844);
    cy.loginAs();
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="entrance-document-actions"]')
      .find('button[aria-label="Create a new document"]')
      .click();
    cy.location('pathname').should('eq', '/ui/entity/add/document');
    cy.location('search').should('eq', '?entranceId=42');
  });

  it('keeps preview and selection separate in table and card views', () => {
    cy.loginAs();
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="associate-documents-button"]', {
      timeout: 30000
    }).click();
    cy.get('input[placeholder="Search for a document..."]')
      .closest('form')
      .find('button[type="submit"]')
      .click();
    cy.wait('@searchDocuments');

    cy.contains('tr', 'Preview document').click();
    cy.wait('@getDocument');
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'contain.text',
      'Preview document'
    );
    cy.contains('[role="dialog"]', 'Detailed document view')
      .find('[aria-label="close"]')
      .click();
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'not.exist'
    );
    cy.contains('button', 'Associate 0 documents').should('be.disabled');

    cy.get('[aria-label="Card view"]').filter(':visible').first().click();
    cy.viewport(390, 844);
    cy.get('[aria-label="Preview"]').click();
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'contain.text',
      'Preview document'
    );
    cy.contains('[role="dialog"]', 'Detailed document view')
      .find('[aria-label="close"]')
      .click();
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'not.exist'
    );
    cy.contains('button', 'Associate 0 documents').should('be.disabled');

    cy.clock(null, ['setTimeout', 'clearTimeout']);
    cy.contains('[data-result-id]', 'Preview document')
      .find('input[type="checkbox"]')
      .trigger('touchstart', {
        force: true,
        touches: [{ clientX: 10, clientY: 10 }]
      });
    cy.tick(600);
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'not.exist'
    );
    cy.contains('[data-result-id]', 'Preview document')
      .find('input[type="checkbox"]')
      .trigger('touchend', { force: true });
    cy.contains('[data-result-id]', 'Preview document')
      .find('input[type="checkbox"]')
      .click({ force: true });
    cy.contains('button', 'Associate 1 document').should('be.enabled');
    cy.contains('[data-result-id]', 'Preview document')
      .find('input[type="checkbox"]')
      .click({ force: true });
    cy.clock().invoke('restore');

    cy.contains('Preview document').click();
    cy.contains('button', 'Associate 1 document').should('be.enabled');
  });

  it('finds and associates a pending document created by another user', () => {
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/advanced-search' },
      request => {
        expect(request.body.includePendingDocuments).to.equal(true);
        request.reply({
          results: [
            {
              id: 7,
              type: 'Article',
              title: 'Pending document',
              validationStatus: 'pending',
              creator: { id: 99, nickname: 'Another user' },
              authors: []
            },
            {
              id: 8,
              type: 'Article',
              title: 'Document awaiting re-validation',
              validationStatus: 'modificationPending',
              authors: []
            }
          ],
          totalResults: 2
        });
      }
    ).as('pendingSearch');
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/42/documents/7' },
      { statusCode: 200, body: {} }
    ).as('associatePendingDocument');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/7' },
      {
        body: {
          id: 7,
          title: 'Pending document',
          type: 'Article',
          files: [],
          authors: [],
          authorsOrganization: [],
          massifs: [],
          entrances: [],
          isDeleted: false,
          isValidated: false
        }
      }
    ).as('getPendingDocument');

    cy.loginAs();
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="associate-documents-button"]', {
      timeout: 30000
    }).click();
    cy.get('input[placeholder="Search for a document..."]')
      .closest('form')
      .find('button[type="submit"]')
      .click();
    cy.wait('@pendingSearch');
    cy.contains('tr', 'Document awaiting re-validation')
      .find('[data-testid="document-validation-badge"]')
      .should('have.length', 1)
      .and('have.attr', 'aria-label', 'Awaiting re-validation');
    cy.contains('tr', 'Pending document')
      .find('[data-testid="document-validation-badge"]')
      .should('have.length', 1)
      .and('have.attr', 'aria-label', 'Awaiting validation');
    cy.contains('tr', 'Pending document').click();
    cy.wait('@getPendingDocument');
    cy.contains('[role="dialog"]', 'Detailed document view').should(
      'contain.text',
      'Pending document'
    );
    cy.contains('[role="dialog"]', 'Detailed document view')
      .find('[aria-label="close"]')
      .click();
    cy.contains('button', 'Associate 0 documents').should('be.disabled');

    cy.get('[aria-label="Card view"]').filter(':visible').first().click();
    cy.contains('[data-result-id]', 'Pending document')
      .find('input[type="checkbox"]')
      .click();
    cy.contains('[data-result-id]', 'Document awaiting re-validation')
      .find('[data-testid="document-validation-badge"]')
      .should('have.length', 1)
      .and('have.attr', 'aria-label', 'Awaiting re-validation');
    cy.contains('button', 'Associate 1 document').click();
    cy.wait('@associatePendingDocument');
  });

  for (const width of [1280, 375]) {
    it(`filters points and links one result at ${width}px`, () => {
      cy.viewport(width, 800);
      const point = { id: 12, label: 'Station', underground: false };
      let linkedPoint = null;
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/documents/7' },
        request =>
          request.reply({
            id: 7,
            title: 'Measurement series',
            type: 'Dataset',
            files: [],
            authors: [],
            authorsOrganization: [],
            massifs: [],
            entrances: [],
            isValidated: true,
            point: linkedPoint
          })
      );
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/points' },
        {
          points: [{ ...point, id: 11, underground: true }, point],
          total: 2
        }
      ).as('points');
      cy.intercept(
        { method: 'PUT', pathname: '/api/v1/points/12/documents/7' },
        request => {
          linkedPoint = point;
          request.reply({ statusCode: 200, body: {} });
        }
      ).as('linkPoint');
      cy.loginAs({ groups: ['User'] });
      cy.visit('/documents/7', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('[data-testid="association-options"]', { timeout: 30000 }).click();
      cy.get('[data-testid="associate-point-option"]').click();
      cy.wait('@points');
      cy.get('[data-testid="points-search"] input').type('Station');
      cy.contains('button', 'Advanced filters').click();
      cy.get('input[aria-label="Region"]').type('Occitanie');
      cy.contains('button[type="submit"]', /^Search$/).click();
      cy.wait('@points').its('request.query').should('include', {
        query: 'Station',
        region: 'Occitanie',
        page: '1'
      });
      cy.get('[data-result-id="11"]').contains('button', 'Select').click();
      cy.get('[role="dialog"]')
        .should('contain.text', '#11')
        .contains('button', 'Cancel')
        .click();
      cy.get('[data-testid="points-search"] input').should(
        'have.value',
        'Station'
      );
      cy.get('[data-result-id="12"]').within(() => {
        cy.get('button, a').first().should('have.text', 'Select').click();
      });
      cy.get('[data-testid="confirm-point-association"]')
        .closest('[role="dialog"]')
        .should('contain.text', 'Measurement series #7')
        .and('contain.text', 'Station #12');
      cy.get('[data-testid="confirm-point-association"]').click();
      cy.wait('@linkPoint');
      cy.get('[data-testid="points-search"]').should('not.exist');
      cy.get('a[href="/ui/points/12"]').should('contain.text', 'Station');
      cy.get('[data-testid="association-options"]').click();
      cy.get('[data-testid="associate-point-option"]').should(
        'have.attr',
        'aria-disabled',
        'true'
      );
      cy.get('[data-testid="associate-entrances-button"]').should('be.visible');
    });
  }

  it('adds a second massif without offering the existing link', () => {
    const first = { id: 21, name: 'Alpine massif' };
    const second = { id: 22, name: 'Alpine foothills' };
    const massifs = [first];
    cy.intercept({ method: 'GET', pathname: '/api/v1/documents/7' }, request =>
      request.reply({
        id: 7,
        title: 'Regional survey',
        type: 'Dataset',
        files: [],
        authors: [],
        authorsOrganization: [],
        isValidated: true,
        massifs
      })
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/search' },
      {
        results: [first, second].map(massif => ({
          ...massif,
          _type: 'massifs'
        }))
      }
    ).as('massifSearch');
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/massifs/22/documents/7' },
      request => {
        massifs.push(second);
        request.reply({ statusCode: 204 });
      }
    ).as('linkMassif');
    cy.loginAs({ groups: ['User'] });
    cy.visit('/documents/7', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="association-options"]', { timeout: 30000 }).click();
    cy.get('[data-testid="associate-massif-option"]').click();
    cy.get('input[placeholder="Search for a massif..."]').type('Alpine');
    cy.wait('@massifSearch')
      .its('request.body.entities')
      .should('deep.equal', ['massifs']);
    cy.get('[role="option"]')
      .should('have.length', 1)
      .and('contain', second.name)
      .click();
    cy.get('[data-testid="confirm-massif-association"]').click();
    cy.wait('@linkMassif');
    cy.get('[data-testid="confirm-massif-association"]').should('not.exist');
    cy.get('a[href="/ui/massifs/21"]').should('contain.text', first.name);
    cy.get('a[href="/ui/massifs/22"]').should('contain.text', second.name);
    cy.get('[data-testid="association-options"]').click();
    cy.get('[data-testid="associate-massif-option"]').should(
      'not.have.attr',
      'aria-disabled',
      'true'
    );
  });

  it('links and unlinks a network from the document card', () => {
    const network = {
      id: 21,
      name: 'Alpine network',
      nbEntrances: 2,
      _type: 'caves'
    };
    let cave = null;
    cy.intercept({ method: 'GET', pathname: '/api/v1/documents/7' }, request =>
      request.reply({
        id: 7,
        title: 'Network survey',
        type: 'Dataset',
        files: [],
        authors: [],
        authorsOrganization: [],
        isValidated: true,
        cave,
        attachedTo: cave && { type: 'cave', id: cave.id, name: cave.name }
      })
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/search' },
      {
        results: [
          network,
          { ...network, id: 22, name: 'Alpine entrance', nbEntrances: 1 }
        ]
      }
    ).as('networkSearch');
    const pathname = '/api/v1/caves/21/documents/7';
    cy.intercept({ method: 'PUT', pathname }, request => {
      cave = network;
      request.reply({ statusCode: 204 });
    }).as('linkNetwork');
    cy.intercept({ method: 'DELETE', pathname }, request => {
      cave = null;
      request.reply({ statusCode: 204 });
    }).as('unlinkNetwork');
    cy.loginAs({ groups: ['User', 'Moderator'] });
    cy.visit('/documents/7', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="association-options"]', { timeout: 30000 }).click();
    cy.get('[data-testid="associate-network-option"]').click();
    cy.get('input[placeholder="Search for a network"]').type('Alpine');
    cy.wait('@networkSearch')
      .its('request.body.entities')
      .should('deep.equal', ['caves']);
    cy.get('[role="option"]')
      .should('have.length', 1)
      .and('contain', network.name)
      .click();
    cy.get('[data-testid="confirm-network-association"]').click();
    cy.wait('@linkNetwork');
    cy.get('a[href="/ui/caves/21"]').should('contain.text', network.name);
    cy.get('[data-testid="association-options"]').click();
    cy.get('[data-testid="associate-network-option"]').should(
      'have.attr',
      'aria-disabled',
      'true'
    );
    cy.get('body').type('{esc}');
    cy.get('button[aria-label="unlink Alpine network"]').click();
    cy.get('[role="dialog"]').contains('button', 'Unlink').click();
    cy.wait('@unlinkNetwork');
    cy.get('a[href="/ui/caves/21"]').should('not.exist');
    cy.get('[data-testid="association-options"]').click();
    cy.get('[data-testid="associate-network-option"]').should(
      'not.have.attr',
      'aria-disabled',
      'true'
    );
  });

  it('closes entrance association when a document is soft-deleted', () => {
    let isDeleted = false;
    cy.intercept({ method: 'GET', pathname: '/api/v1/documents/7' }, request =>
      request.reply({
        id: 7,
        title: 'Preview document',
        type: 'Article',
        files: [],
        authors: [],
        authorsOrganization: [],
        massifs: [],
        entrances: [{ id: 42, name: 'Test entrance' }],
        isDeleted,
        isValidated: true
      })
    );
    cy.intercept(
      { method: 'DELETE', pathname: '/api/v1/documents/7' },
      request => {
        isDeleted = true;
        request.reply({ statusCode: 200, body: {} });
      }
    ).as('deleteDocument');
    cy.loginAs({ groups: ['User', 'Moderator'] });
    cy.visit('/documents/7', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[data-testid="associate-entrances-button"]', {
      timeout: 30000
    }).click();
    cy.get('input[placeholder="Entrance name"]').should('exist');

    cy.get('[aria-label="Delete"]').click();
    cy.contains('[role="dialog"]', 'Delete this Document?')
      .contains('button', /^Delete$/)
      .click();
    cy.wait('@deleteDocument');

    cy.get('[data-testid="associate-entrances-button"]').should('not.exist');
    cy.get('input[placeholder="Entrance name"]').should('not.exist');
    cy.contains('Test entrance').should('exist');
  });
});
