const documents = [
  {
    id: 7,
    title: 'Alpha article',
    datePublication: '1997',
    type: 'Article',
    description: 'Survey of the lower passage.',
    parent: { issue: '42', parent: { title: 'Caving Review' } },
    pages: '5-8',
    identifierType: 'URL',
    identifier: 'https://example.org/article',
    files: [{ fileName: 'article.pdf', completePath: '/article.pdf' }],
    authors: [{ nickname: 'Alex' }],
    authorsOrganization: []
  },
  {
    id: 8,
    title: 'Zeta issue',
    datePublication: '2017',
    type: 'Issue',
    files: [],
    authors: [],
    authorsOrganization: []
  }
];

const mockEntrance = entries => {
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/entrances/42' },
    {
      body: {
        id: 42,
        name: 'Test entrance',
        isDeleted: false,
        documents: entries,
        massifs: [],
        locations: [],
        descriptions: [],
        riggings: [],
        histories: [],
        comments: []
      }
    }
  );
};

describe('Entrance documents', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: { languages: [] } }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/licenses' },
      { body: { licenses: [] } }
    );
  });

  it('gives a gallery the full row after a PDF and continues keyboard navigation on expansion', () => {
    cy.viewport(1440, 900);
    mockEntrance([
      {
        id: 21,
        type: 'Topographic Drawing',
        title: 'Survey',
        files: [{ fileName: 'survey.pdf', completePath: '/survey.pdf' }]
      },
      {
        id: 22,
        type: 'Image',
        title: 'Gallery',
        files: Array.from({ length: 12 }, (_, i) => ({
          id: i + 1,
          fileName: `Cave-${i + 1}.jpg`,
          completePath: `/images/caves/gours.jpg?v=${i}`
        }))
      },
      ...documents
    ]);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('#documents').should(([panel]) => {
      const gallery = panel
        .querySelector('[data-testid="document-gallery"]')
        .getBoundingClientRect();
      const pdf = panel
        .querySelector('a[href="/survey.pdf"]')
        .getBoundingClientRect();
      expect(gallery.top).to.be.greaterThan(pdf.bottom);
      expect(gallery.width).to.be.greaterThan(panel.clientWidth * 0.9);
    });
    cy.contains('#documents button', 'Show more').focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.attr', 'aria-label', 'Cave-11.jpg');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.attr', 'aria-label', 'Cave-12.jpg');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.attr', 'aria-expanded', 'true');
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.attr', 'aria-expanded', 'false');
    cy.get('[data-testid="document-gallery"] button').should('have.length', 10);
  });

  it('fits a collection of PDFs in a grid and limits the initial list on phones', () => {
    cy.viewport(1480, 900);
    mockEntrance([
      {
        id: 21,
        type: 'Image',
        title: 'Survey sheets',
        files: Array.from({ length: 12 }, (_, i) => ({
          id: i + 1,
          fileName: `Survey - sheet ${i + 1}.pdf`,
          completePath: `/sheet-${i + 1}.pdf`
        }))
      },
      {
        id: 22,
        type: 'Topographic Data',
        title: 'Survey data',
        files: [{ id: 13, fileName: 'survey.tro', completePath: '/survey.tro' }]
      }
    ]);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    const pdfLinks = '#documents a[href$=".pdf"]:visible';
    cy.contains('#documents h3', 'Other documents').should('contain', '2');
    cy.get(pdfLinks)
      .should('have.length', 12)
      .and(links => {
        const positions = Array.from(
          links,
          link => link.getBoundingClientRect().top
        );
        expect(new Set(positions).size).to.be.at.most(3);
      });
    cy.viewport(390, 844);
    cy.get(pdfLinks).should('have.length', 4);
    cy.contains('#documents button', 'Show more')
      .should('contain', '+8')
      .focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.attr', 'href', '/sheet-5.pdf');
    cy.get(pdfLinks).should('have.length', 12);
    cy.contains('#documents button', 'Show less').click();
    cy.get(pdfLinks).should('have.length', 4);
    cy.contains('#documents a', 'survey.tro').should(
      'have.attr',
      'href',
      '/survey.tro'
    );
    cy.get('#documents').should(([panel]) => {
      expect(panel.scrollWidth).to.be.at.most(panel.clientWidth + 1);
    });
  });

  it('only folds other document summaries that exceed three lines at the current width', () => {
    cy.viewport(1280, 900);
    const description =
      'Readings recorded every hour at the entrance and in the lower passage. The second sensor was moved upstream in July. Gaps in the records correspond to maintenance visits and battery changes.';
    mockEntrance([
      {
        id: 23,
        type: 'Dataset',
        title: 'Water levels',
        description,
        files: [
          { id: 14, fileName: 'readings.csv', completePath: '/readings.csv' }
        ]
      }
    ]);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.contains('#documents', description).should('be.visible');
    cy.contains('#documents button', 'Read more').should('not.exist');
    cy.viewport(390, 844);
    cy.contains('#documents button', 'Read more').click();
    cy.contains('#documents button', 'Show less').should(
      'have.attr',
      'aria-expanded',
      'true'
    );
    cy.contains('#documents button', 'Show less').click();
    cy.viewport(1280, 900);
    cy.contains('#documents button', 'Read more').should('not.exist');
  });

  it('keeps the bibliography beside the gallery and limits unlinking to direct links', () => {
    cy.viewport(1480, 900);
    cy.loginAs({ groups: ['User', 'Moderator'] });
    mockEntrance([
      {
        id: 3,
        type: 'Image',
        title: 'Entrance',
        files: Array.from({ length: 3 }, (_, i) => ({
          id: i + 5,
          fileName: `entrance-${i}.jpg`,
          completePath: `/images/caves/gours.jpg?v=${i}`
        }))
      },
      documents[0],
      { ...documents[1], isLinkedToCave: true }
    ]);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('#documents [data-testid="document-gallery"]').should('be.visible');
    cy.get('#documents').should(([panel]) => {
      const gallery = panel.querySelector('[data-testid="document-gallery"]');
      const article = panel.querySelector('article');
      expect(article.getBoundingClientRect().left).to.be.greaterThan(
        gallery.getBoundingClientRect().right
      );
    });
    cy.get('#documents article button[aria-label="Unlink this document"]')
      .should('have.length', 1)
      .and('have.text', '')
      .click();
    cy.contains('[role="dialog"]', 'Unlink this document?').should(
      'be.visible'
    );
  });

  [320, 390, 1280].forEach(width => {
    it(`sorts the bibliography independently at ${width}px`, () => {
      mockEntrance(documents);
      cy.loginAs();
      cy.viewport(width, 900);
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('#documents').should('be.visible');
      cy.get('#documents button[aria-label="Copy bibliography"]').should(
        'be.visible'
      );
      cy.get('#documents article').should('have.length', 2);
      cy.contains('#documents article', 'Alpha article').within(() => {
        cy.get('a')
          .should('have.length', 1)
          .and('have.attr', 'href')
          .and('include', '/documents/7');
        cy.get('cite').should('have.text', 'Caving Review');
        cy.get('[role="img"][aria-label="Identifier URL"]').should(
          'be.visible'
        );
        cy.get('[role="img"][aria-label="File available"]').should(
          'be.visible'
        );
        cy.get('button').should('have.length', 1);
        cy.contains('button', 'Summary').should(
          'have.attr',
          'aria-expanded',
          'false'
        );
        cy.contains('button', 'Summary').click();
        cy.contains('Survey of the lower passage.').should('be.visible');
        cy.contains('button', 'Summary').click();
        cy.contains('Survey of the lower passage.').should('not.exist');
      });
      cy.get('#documents').should(([panel]) => {
        expect(panel.scrollWidth).to.be.at.most(panel.clientWidth + 1);
      });
      cy.get('#documents [role="combobox"][aria-label="Sort by"]')
        .should('have.length', 1)
        .and('be.visible');
      cy.get('#documents article a').first().should('have.text', 'Zeta issue');
      cy.get('#documents [role="combobox"][aria-label="Sort by"]').click();
      cy.get('[role="tooltip"]').should('not.exist');
      cy.get('[role="option"][aria-selected="true"]').should(
        'have.text',
        'Publication - Newest first'
      );
      cy.contains('[role="option"]', 'Title').click();
      cy.get('#documents [role="combobox"]').should($control => {
        const description = $control[0].ownerDocument.getElementById(
          $control.attr('aria-describedby')
        );
        expect(description.textContent).to.eq('Title');
      });
      cy.get('#documents').should($section => {
        const links = Array.from($section[0].querySelectorAll('a'));
        const first = links.find(link => link.textContent === 'Alpha article');
        const second = links.find(link => link.textContent === 'Zeta issue');
        expect(first.compareDocumentPosition(second)).to.eq(
          Node.DOCUMENT_POSITION_FOLLOWING
        );
      });
      cy.screenshot(`entrance-document-controls-${width}`);
    });
  });
});
