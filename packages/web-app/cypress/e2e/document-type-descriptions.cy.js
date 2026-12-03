import messages from '../../public/lang/fr.json';
import { documentTypes } from '../fixtures/document-types.json';

// Replaying React timers after a screenshot can trigger error #177 on Firefox.
// Keep timers running for these diagnostic captures.
const SCREENSHOT_OPTIONS = {
  capture: 'viewport',
  disableTimersAndAnimations: false
};

const expectFieldInView = ([field]) => {
  const win = field.ownerDocument.defaultView;
  const bounds = field.getBoundingClientRect();
  let scrollContainer = field.parentElement;
  while (
    scrollContainer &&
    !/auto|scroll/.test(win.getComputedStyle(scrollContainer).overflowY)
  ) {
    scrollContainer = scrollContainer.parentElement;
  }
  const scrollBounds = scrollContainer?.getBoundingClientRect();
  expect(bounds.top).to.be.at.least(Math.max(0, scrollBounds?.top ?? 0) - 1);
  expect(bounds.bottom).to.be.at.most(
    Math.min(win.innerHeight, scrollBounds?.bottom ?? win.innerHeight) + 1
  );
};

describe('Document type descriptions', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/account' },
      { body: { id: 1, nickname: 'TestCaver', language: 'fra' } }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/types' },
      { fixture: 'document-types.json' }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: { languages: [{ id: 'fra', part1: 'fr', refName: 'French' }] } }
    );
    [
      ['documents/identifierTypes', 'identifierTypes'],
      ['documents/subjects', 'subjects'],
      ['file-formats', 'fileFormats'],
      ['licenses', 'licenses'],
      ['documents', 'documents']
    ].forEach(([path, key]) => {
      cy.intercept(
        { method: 'GET', pathname: `/api/v1/${path}` },
        { body: { [key]: [] } }
      );
    });
    cy.loginAs();
  });

  it('accepts a file dropped on an article when the issue already has a PDF', () => {
    cy.viewport(1280, 900);
    cy.intercept('GET', '**/api/v1/documents/42', {
      id: 42,
      title: 'Journal issue',
      type: 'Issue',
      identifierType: 'url',
      identifier: 'https://example.test/issue.pdf'
    });
    cy.intercept('GET', '**/api/v1/file-formats', {
      fileFormats: [{ mimeType: 'application/pdf', extension: 'pdf' }]
    });
    cy.visit('/entity/add/document?type=Article&parentId=42', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'fr')
    });
    cy.contains(messages['documentForm.articlePagesSuffice']).should(
      'be.visible'
    );
    cy.get('[data-testid="file-dropzone"]').should('not.exist');
    const disclosure = messages['documentForm.addArticleFiles'];
    cy.contains('button', disclosure)
      .should('have.attr', 'aria-expanded', 'false')
      .click();
    cy.contains('button', disclosure).should(
      'have.attr',
      'aria-expanded',
      'true'
    );
    cy.get('[data-testid="file-dropzone"]')
      .should(([zone]) => {
        expect(zone.getAttribute('aria-label')).to.equal(
          messages['Drop files here or click to select']
        );
        expect(zone.getAttribute('aria-disabled')).to.equal('false');
      })
      .selectFile(
        {
          contents: Cypress.Buffer.from('%PDF-1.4 test'),
          fileName: 'article.pdf',
          mimeType: 'application/pdf'
        },
        { action: 'drag-drop' }
      );
    cy.get('[data-testid="selected-file-article.pdf"]').should('be.visible');
  });

  it('labels and validates a report page count in the form and displays it in its metadata', () => {
    cy.viewport(1280, 900);
    cy.intercept('GET', '**/api/v1/documents/42', {
      id: 42,
      type: 'Report',
      title: 'Expedition report',
      isValidated: true,
      mainLanguage: 'fra',
      pages: '24',
      files: []
    });
    const language = {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'fr')
    };
    cy.visit('/documents/42', language);
    cy.contains(messages['Number of pages']).should('be.visible');
    cy.contains(/^24$/).should('be.visible');

    cy.visit('/entity/add/document', language);
    cy.get('[data-testid="document-type-21"]').click();
    cy.get('[data-document-field="pages"]').within(() => {
      cy.contains('label', messages['Number of pages']).should('be.visible');
      cy.get('input').type('10-12');
      cy.get('input').should('have.attr', 'aria-invalid', 'true');
      cy.contains(messages['documentForm.invalidPageCount']).should(
        'be.visible'
      );
      cy.get('input').clear();
      cy.get('input').type('24');
      cy.get('input').should('have.attr', 'aria-invalid', 'false');
    });
  });

  it('shows all types in one disclosure when editing on mobile', () => {
    cy.viewport(390, 844);
    cy.intercept('GET', '**/api/v1/documents/7', {
      id: 7,
      type: 'Book',
      title: 'Book to edit',
      files: [],
      authors: [],
      authorsOrganization: []
    });
    cy.visit('/documents/7/edit');
    cy.get('[data-testid="document-change-type"]')
      .should('have.attr', 'aria-expanded', 'false')
      .click();
    cy.get('[data-testid="document-other-types-toggle"]').should('not.exist');
    cy.get('[data-testid="document-type-search"]').should('not.exist');
    cy.get('[data-testid="document-type-2"]').should('be.visible').click();
    cy.get('[data-testid="document-change-type"]').should(
      'have.attr',
      'aria-expanded',
      'false'
    );
  });

  [390, 1280].forEach(width => {
    it(`shows descriptions without hover or clipped text at ${width}px`, () => {
      cy.viewport(width, 900);
      cy.visit('/entity/add/document', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'fr')
      });
      cy.get('[data-testid="document-type-4"]', { timeout: 60000 }).should(
        'be.visible'
      );
      cy.get('[data-testid="document-type-4"]').click();
      cy.get('[data-testid="document-type-4"]')
        .should('have.attr', 'aria-pressed', 'true')
        .find('[data-testid="document-type-selected"]')
        .should('be.visible');
      cy.get('[data-testid="document-type-4"]').then(([firstCard]) => {
        const firstIcon = firstCard
          .querySelector('[data-testid="document-type-icon"]')
          .getBoundingClientRect();
        const firstTitle = firstCard
          .querySelector('[data-testid="document-type-name"]')
          .getBoundingClientRect();
        [21, 13].forEach(id => {
          cy.get(`[data-testid="document-type-${id}"]`).should(([card]) => {
            const icon = card
              .querySelector('[data-testid="document-type-icon"]')
              .getBoundingClientRect();
            const title = card
              .querySelector('[data-testid="document-type-name"]')
              .getBoundingClientRect();
            expect(icon.top).to.be.closeTo(firstIcon.top, 1);
            expect(title.top).to.be.closeTo(firstTitle.top, 1);
            expect(icon.left).to.be.greaterThan(firstIcon.right);
            expect(
              card.ownerDocument.defaultView.getComputedStyle(
                card.querySelector('[data-testid="document-type-name"]')
              ).fontWeight
            ).to.equal('600');
          });
        });
      });
      cy.screenshot(`document-types-initial-${width}`, SCREENSHOT_OPTIONS);
      cy.get('[data-testid="document-other-types-toggle"]').click();

      cy.get('[data-testid="document-other-types"] [aria-pressed]').should(
        cards => {
          const names = Array.from(
            cards,
            card =>
              card.querySelector('[data-testid="document-type-name"]')
                .textContent
          );
          expect(names).to.deep.equal([
            'Article',
            'Livre',
            'Collection',
            'Numéro',
            'Texte',
            'Carte',
            'Données topographiques',
            'Jeu de données',
            'Vidéo',
            'Audio',
            'Ressource interactive',
            'Logiciel',
            'Objet physique',
            'Évènement',
            'Service',
            'Autorisation de publication'
          ]);
        }
      );

      documentTypes.forEach(docType => {
        cy.get(`[data-testid="document-type-${docType.id}"]`).scrollIntoView();
        if (docType.name === 'Book') {
          cy.get(`[data-testid="document-type-${docType.id}"]`)
            .should('contain.text', messages.Book)
            .find('[data-testid="document-type-description"]')
            .should('not.exist');
          return;
        }
        cy.get(`[data-testid="document-type-${docType.id}"]`)
          .should('contain.text', messages[docType.name])
          .find('[data-testid="document-type-description"]')
          .should('be.visible')
          .and('not.be.empty')
          .should(([paragraph]) => {
            expect(paragraph.scrollWidth).to.be.at.most(
              paragraph.clientWidth + 1
            );
            expect(paragraph.scrollHeight).to.be.at.most(
              paragraph.clientHeight + 1
            );
            const lineHeight = parseFloat(
              paragraph.ownerDocument.defaultView.getComputedStyle(paragraph)
                .lineHeight
            );
            const maxLines =
              width < 600 && [4, 12, 13, 21].includes(docType.id) ? 3 : 2;
            expect(paragraph.clientHeight).to.be.at.most(
              lineHeight * maxLines + 1
            );
          });
      });

      [
        [1, 'Ensemble de revues'],
        [20, 'Accord de diffusion et licence'],
        [12, 'Notice, fiche, document autonome…'],
        [10, 'Audio']
      ].forEach(([id, text]) => {
        cy.get(`[data-testid="document-type-${id}"]`).should(
          'contain.text',
          text
        );
      });

      cy.get('[data-testid="document-type-2"]').scrollIntoView();
      cy.get('[data-testid="document-type-2"]')
        .should('contain.text', 'Mesures, relevés, tableaux…')
        .and('not.contain.text', '3D')
        .and('not.contain.text', 'GLB');
      cy.get('[data-testid="document-type-5"]').should(
        'contain.text',
        'Vue 3D, visite virtuelle'
      );
      cy.get('[data-testid="document-type-7"]').should(
        'contain.text',
        'Objet matériel, échantillon'
      );
      cy.get('[role="tooltip"]').should('not.exist');
      cy.screenshot(`document-type-descriptions-${width}`, SCREENSHOT_OPTIONS);
      cy.get('[data-testid="document-type-search"]').should('not.exist');
      cy.get('[data-testid="document-type-2"]').click();
      cy.get('[data-testid="document-other-types-toggle"]')
        .should('have.attr', 'aria-expanded', 'false')
        .and('contain.text', 'Jeu de données');
      cy.get('[data-testid="document-type-2"]').should('not.be.visible');
      cy.get('[data-testid="document-other-types-toggle"]').click();
      cy.get('[data-testid="document-type-2"]')
        .should('be.visible')
        .and('have.attr', 'aria-pressed', 'true')
        .find('[data-testid="document-type-name"]')
        .should(([name]) => {
          expect(
            name.ownerDocument.defaultView.getComputedStyle(name).color
          ).to.equal('rgba(0, 0, 0, 0.95)');
        });
      cy.screenshot(`document-type-selected-${width}`, SCREENSHOT_OPTIONS);
    });
  });

  // Run the native keypress last. Chromium can keep the activation it grants
  // across tests, so later drafts in this spec could also prompt on unload.
  it('reveals the next field after a pointer selection and keeps featured types keyboard accessible', () => {
    cy.viewport(390, 667);
    cy.on('window:before:load', win => {
      // Native keyboard input can let Chrome show a draft's beforeunload prompt
      // during test isolation, which Cypress cannot dismiss.
      // https://github.com/cypress-io/cypress/issues/28553
      const addEventListener = win.addEventListener.bind(win);
      cy.stub(win, 'addEventListener').callsFake((type, ...args) => {
        if (type !== 'beforeunload') addEventListener(type, ...args);
      });
    });
    cy.visit('/entity/add/document', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'fr')
    });
    cy.get('[data-testid="document-other-types-toggle"]')
      .find('[data-testid="document-other-types-count"]')
      .should('have.text', '16');
    cy.get('[data-testid="document-other-types-toggle"]').click();
    cy.contains('h2', messages.Details).should('not.exist');

    cy.get('[data-testid="document-type-18"]').click();
    cy.get('[data-testid="document-parent-search"]').should(expectFieldInView);
    cy.get('[data-testid="document-parent"]')
      .find('[data-testid="document-type-icon"]')
      .should('be.visible');
    cy.get('[data-testid="file-picker"]').should('not.exist');
    cy.contains('label', messages['documentForm.articleTitle']).should('exist');

    cy.get('[data-testid="document-other-types-toggle"]').click();
    cy.get('[data-testid="document-type-3"]').click();
    cy.get('[data-testid="document-title"] input').should(expectFieldInView);
    cy.contains('h2', messages.Files).should('not.exist');
    cy.contains('h2', messages.Details).should('exist');
    cy.get('[data-testid="document-other-types-toggle"]').should(
      'have.attr',
      'aria-expanded',
      'false'
    );

    cy.get('[data-testid="document-type-4"]').focus();
    cy.focused().should('have.attr', 'data-testid', 'document-type-4');
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.attr', 'aria-pressed', 'true');
    cy.focused().should('have.attr', 'data-testid', 'document-type-4');

    cy.get('[data-testid="document-submit"]').click();
    cy.get('[data-testid="document-title"] input')
      .should('be.focused')
      .and('have.attr', 'aria-invalid', 'true');
  });
});
