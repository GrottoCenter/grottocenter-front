import messages from '../../public/lang/fr.json';
import { mockDocumentTypes } from '../support/mockDocumentTypes';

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

describe('Document type keyboard selection', () => {
  beforeEach(mockDocumentTypes);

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
