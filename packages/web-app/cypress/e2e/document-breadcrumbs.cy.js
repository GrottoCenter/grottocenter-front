const collection = {
  id: 1,
  title: 'International Journal of Cave and Karst Research',
  type: 'Collection',
  isValidated: true,
  authors: [],
  authorsOrganization: []
};
const issue = {
  ...collection,
  id: 2,
  title: `${collection.title} No 99 (July–September 2017)`,
  type: 'Issue'
};
const article = {
  ...collection,
  id: 3,
  title: 'Cave survey',
  type: 'Article',
  parent: issue
};
const breadcrumbs = 'nav[aria-label="Navigation"]';
const journalLink = `${breadcrumbs} a[href="/ui/documents/1"]`;
const issueLink = `${breadcrumbs} a[href="/ui/documents/2"]`;

const mockDocument = (id, response) =>
  cy.intercept(
    { method: 'GET', pathname: `/api/v1/documents/${id}` },
    response
  );

const visitArticle = () => {
  cy.visit('/documents/3', {
    onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
  });
  cy.get('h1', { timeout: 30000 }).should('have.text', article.title);
};

describe('Document breadcrumbs', () => {
  beforeEach(() => {
    cy.viewport(320, 800);
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    [collection, article].forEach(document => {
      mockDocument(document.id, { body: document });
    });
    cy.intercept('GET', '**/api/v1/documents/*/children', {
      body: { documents: [] }
    });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: { languages: [] } }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/licenses' },
      { body: { licenses: [] } }
    );
  });

  it('fits long labels on mobile and supports both links by keyboard', () => {
    mockDocument(issue.id, { body: { ...issue, parent: collection } });
    visitArticle();

    cy.get(`${breadcrumbs} a`).should($links => {
      expect([...$links].map(link => link.textContent)).to.deep.equal([
        collection.title,
        issue.title
      ]);
      $links.each((_, link) => {
        expect(link.getBoundingClientRect().right).to.be.at.most(320);
        expect(link.scrollWidth).to.be.at.most(link.clientWidth + 1);
      });
    });
    cy.get(journalLink).should('be.visible').focus();
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('match', issueLink);
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.location('pathname').should('eq', '/ui/documents/2');
    cy.get('h1').should('have.text', issue.title);
    cy.get(`${breadcrumbs} a`).should('have.length', 1);

    cy.get(journalLink).focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.location('pathname').should('eq', '/ui/documents/1');
    cy.get('h1').should('have.text', collection.title);
    cy.get(breadcrumbs).should('not.exist');
  });

  it('keeps the article and issue link available after a failed lookup', () => {
    mockDocument(issue.id, { statusCode: 404, body: {} }).as('issue');
    visitArticle();
    cy.wait('@issue');

    cy.get('h1').should('have.text', article.title);
    cy.get(issueLink).should('be.visible');
    cy.get(journalLink).should('not.exist');
  });
});
