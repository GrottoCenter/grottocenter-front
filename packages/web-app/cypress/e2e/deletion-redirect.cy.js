const expectOrganizationIcon = name => {
  cy.get('@sourceIcon').then(iconSrc => {
    cy.get('[data-testid="deletion-source"]')
      .should('contain.text', name)
      .find('img')
      .should('have.attr', 'src', iconSrc);
  });
};

const scenarios = [
  {
    path: 'organizations',
    source: {
      name: 'Source organization',
      type: 'SPELEOLOGY',
      cavers: [],
      exploredEntrances: [{ id: 101, name: 'Linked entrance' }],
      exploredNetworks: [{ id: 102, name: 'Linked network', nbEntrances: 2 }]
    },
    target: { name: 'Destination organization', cavers: [] }
  },
  {
    path: 'documents',
    source: {
      title: 'Source document',
      type: 'Article',
      isValidated: true,
      authors: [],
      authorsOrganization: []
    },
    target: {
      title: 'Destination document '.repeat(12).trim(),
      type: 'Article',
      isValidated: true,
      authors: [],
      authorsOrganization: []
    }
  },
  {
    path: 'massifs',
    source: { name: 'Source massif' },
    target: { name: 'Destination massif' }
  }
];

describe('Deletion with an existing redirect', () => {
  scenarios.forEach(({ path, source, target }) => {
    it(`reuses the soft-delete destination for permanent deletion of ${path}`, () => {
      cy.viewport(1280, 900);
      cy.mockApiCatchAll();
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/account' },
        { body: { id: 1, nickname: 'TestCaver', language: 'eng' } }
      );
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/languages' },
        { body: { languages: [] } }
      );
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/licenses' },
        { body: { licenses: [] } }
      );
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/documents/42/children' },
        { body: { documents: [] } }
      );
      let current = { id: 42, isDeleted: false, ...source };
      let hasPendingAttachments = path === 'documents';
      const destination = { id: 43, isDeleted: false, ...target };
      cy.intercept({ method: 'GET', pathname: `/api/v1/${path}/42` }, request =>
        request.reply({ body: current })
      ).as('source');
      cy.intercept(
        { method: 'GET', pathname: `/api/v1/${path}/43` },
        { body: destination }
      ).as('target');
      cy.intercept(
        { method: 'POST', pathname: '/api/v1/search' },
        { body: { results: [{ ...destination, _type: path }] } }
      ).as('search');
      cy.intercept(
        { method: 'DELETE', pathname: `/api/v1/${path}/42` },
        request => {
          if (hasPendingAttachments && request.query.isPermanent === '1') {
            hasPendingAttachments = false;
            request.reply({
              statusCode: 409,
              body: {
                message:
                  'Cannot merge a document with pending attachments. Review the attachments first.'
              }
            });
            return;
          }
          current = { ...current, isDeleted: true, redirectTo: 43 };
          request.reply({ body: current });
        }
      ).as('delete');
      cy.loginAs({ groups: ['User', 'Administrator'] });
      cy.visit(`/${path}/42`, {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.wait('@source');
      cy.get('h1')
        .should('not.contain', '#42')
        .parent()
        .contains('#42')
        .should('be.visible')
        .and('have.css', 'font-size', '14px');

      if (path === 'organizations') {
        cy.get('[data-testid="organization-type"] img')
          .invoke('attr', 'src')
          .as('sourceIcon', { type: 'static' });
        // MUI's generated icon test IDs are omitted from production builds.
        // Use the application-owned IDs so this also checks the CI bundle.
        cy.get('[data-testid="unlink-network-icon"]').should('have.length', 1);
        cy.get('[data-testid="unlink-entrance-icon"]').should('have.length', 1);
      }

      cy.get('button[aria-label="Delete"]').click();
      cy.get('[role="dialog"]').within(() => {
        if (path === 'organizations') {
          expectOrganizationIcon(source.name);
        }
        cy.contains(
          '[data-testid="deletion-source"] p',
          source.title ?? source.name
        ).then($title => {
          cy.contains('#42')
            .should('be.visible')
            .and('have.css', 'font-size', '11px')
            .and($id => {
              const title = $title[0].getBoundingClientRect();
              const id = $id[0].getBoundingClientRect();
              expect(id.top).to.be.closeTo(title.bottom, 1);
            });
        });
        cy.get('[role="combobox"]').type('Destination');
      });
      cy.wait('@search');
      cy.get('[role="option"]')
        .contains('#43')
        .should('be.visible')
        .and('have.css', 'font-size', '11px');
      cy.contains('[role="option"]', target.title ?? target.name)
        .should('contain.text', '#43')
        .click();
      cy.get('[role="dialog"]').within(() => {
        cy.contains('#43').should('be.visible');
        cy.contains('button', /^Delete$/).click();
      });
      cy.wait('@delete').then(({ request }) => {
        expect(request.query.entityId).to.equal('43');
        expect(request.query).not.to.have.property('isPermanent');
      });
      cy.get('[role="dialog"]').should('not.exist');
      cy.location('pathname').should('equal', `/ui/${path}/42`);

      cy.contains('button', /^Permanently delete$/).click();
      cy.wait('@target');
      cy.get('[role="dialog"]').within(() => {
        if (path === 'organizations') {
          expectOrganizationIcon(source.name);
        }
        cy.contains(target.title ?? target.name).should('be.visible');
        cy.get('[role="combobox"]').should('not.exist');
        cy.contains('button', /^Cancel$/).click();
      });
      cy.get('[role="dialog"]').should('not.exist');
      cy.contains('button', /^Permanently delete$/).click();
      cy.get('[role="dialog"]').within(() => {
        cy.contains(target.title ?? target.name).should('be.visible');
        cy.contains('button', /^Merge and permanently delete$/)
          .should('be.enabled')
          .click();
      });
      cy.wait('@delete').then(({ request }) => {
        expect(request.query).to.include({ entityId: '43', isPermanent: '1' });
      });
      if (path === 'documents') {
        cy.location('pathname').should('equal', '/ui/documents/42');
        cy.get('[role="dialog"]').within(() => {
          cy.contains(
            '[role="alert"]',
            'This document has unvalidated attachments in a pending edit. Review the edit in moderation before merging.'
          ).should('be.visible');
          cy.contains(target.title).should('be.visible');
          cy.contains('button', /^Merge and permanently delete$/).click();
        });
        cy.wait('@delete').then(({ request }) => {
          expect(request.query).to.include({
            entityId: '43',
            isPermanent: '1'
          });
        });
      }
      cy.location('pathname').should('equal', `/ui/${path}/43`);
    });
  });
});
