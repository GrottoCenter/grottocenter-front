const COMMENT = {
  id: 12,
  title: 'A memorable visit',
  body: 'My visit notes.',
  author: { id: 1, nickname: 'TestCaver' },
  language: 'eng',
  isDeleted: false
};

const visitEntrance = ({
  isExplored = false,
  comments = [],
  width = 1280
} = {}) => {
  cy.viewport(width, 900);
  cy.mockApiCatchAll();
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/account' },
    { body: { id: 1, nickname: 'TestCaver', language: 'eng' } }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/languages' },
    { body: { languages: [{ id: 'eng', part1: 'en', refName: 'English' }] } }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/cavers/1' },
    { body: { id: 1, exploredEntrances: isExplored ? [{ id: 42 }] : [] } }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/entrances/42' },
    {
      body: {
        id: 42,
        name: 'Test entrance',
        latitude: 45,
        longitude: 5,
        language: 'eng',
        isDeleted: false,
        locations: [],
        descriptions: [],
        histories: [],
        riggings: [],
        documents: [],
        comments,
        cave: { id: 2, name: 'Test entrance', entrances: [{ id: 42 }] }
      }
    }
  );
  cy.loginAs();
  cy.visit('/entrances/42', {
    onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
  });
};

const visitComments = options => {
  visitEntrance(options);
  cy.contains('[role="tab"]', 'Comments', { timeout: 20000 }).click();
};

const fillComment = () => {
  cy.get('[data-testid="comment-title"] input').type(COMMENT.title);
  cy.get('[data-testid="comment-body"] textarea').first().type(COMMENT.body);
};

const submitComment = () =>
  cy.get('[data-testid="comment-form"] button[type="submit"]').click();

describe('Comment publication and explored entrances', () => {
  it('opens the comment form from the overview and keeps it closed after cancellation', () => {
    visitEntrance({ width: 390 });
    const shortcut = 'Comment and rate';
    const form = '[data-testid="comment-form"]';
    cy.contains('button', shortcut, { timeout: 20000 }).click();
    cy.location('search').should('eq', '?tab=comments');
    cy.get(form).should('be.visible');
    cy.focused().should('have.attr', 'aria-label', shortcut);
    cy.get('[data-testid="create-comment"]').click();
    cy.get(form).should('not.exist');

    cy.get('[data-testid="page-tab-information"]').click();
    cy.get('[data-testid="page-tab-comments"]').click();
    cy.get(form).should('not.exist');

    cy.get('[data-testid="page-tab-information"]').click();
    cy.contains('button', shortcut).click();
    cy.get(form).should('be.visible');
  });

  it('previews Markdown links and formats text with the compact toolbar', () => {
    visitComments();
    cy.viewport(360, 800);
    cy.get('[data-testid="create-comment"]').click();
    cy.get('[data-testid="comment-title"] input').type(COMMENT.title);
    const source =
      '# Approach\n\n- [Relative porche](/ui/entrances/170585)\n- [Absolute porche](https://grottocenter.org/ui/entrances/170585)\n- Plain porche\n\nFollow the trail to [**Foussoubie** entrance](/ui/entrances/170585).\n\nFootpath';
    const input = '[data-testid="comment-body"] textarea';
    cy.get(input).first().type(source);
    cy.get('button[aria-label="Bold"]').should('be.visible');
    cy.get('button[aria-label="Link"]').should('be.visible');
    cy.get('button[aria-label="More formatting options"]').click();
    cy.contains('[role="menuitem"]', 'Italic').should('be.visible');
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.contains('[role="menuitem"]', 'Italic').should('not.exist');
    cy.get(input)
      .first()
      .then(([element]) =>
        element.setSelectionRange(
          source.length - 'Footpath'.length,
          source.length
        )
      );
    cy.get('button[aria-label="Bold"]').click();
    cy.get(input)
      .first()
      .should('have.value', source.replace('Footpath', '**Footpath**'));
    cy.contains('[role="tab"]', 'Preview').click();
    cy.get('[role="tabpanel"]:visible')
      .contains('h5', 'Approach')
      .should('be.visible');
    cy.get('button[aria-label="Bold"]').should('not.exist');
    cy.contains('a', 'Relative porche').should(
      'have.attr',
      'href',
      '/ui/entrances/170585'
    );
    cy.contains('a', 'Absolute porche').should(
      'have.attr',
      'href',
      'https://grottocenter.org/ui/entrances/170585'
    );
    cy.get('a')
      .contains('Relative porche')
      .then(([anchor]) => {
        const icon = anchor.querySelector(
          '[data-testid="markdown-entity-icon"]'
        );
        const style = anchor.ownerDocument.defaultView.getComputedStyle(icon);
        expect(style.backgroundImage).to.match(/entrance|data:image/);
        const heights = [...anchor.closest('ul').children].map(
          item => item.getBoundingClientRect().height
        );
        expect(heights[0]).to.be.closeTo(heights[2], 0.1);
        expect(heights[1]).to.be.closeTo(heights[2], 0.1);
      });
    cy.contains('a', 'Foussoubie entrance').then(([anchor]) => {
      const paragraph = anchor.closest('p');
      const range = anchor.ownerDocument.createRange();
      range.selectNode(paragraph.firstChild);
      paragraph.style.inlineSize = `${Math.ceil(range.getBoundingClientRect().width) + 22}px`;
      const icon = anchor.querySelector('[data-testid="markdown-entity-icon"]');
      const firstWord = anchor.querySelector('strong');
      expect(icon.getBoundingClientRect().top).to.be.greaterThan(
        range.getBoundingClientRect().top
      );
      expect(icon.getBoundingClientRect().top).to.be.closeTo(
        firstWord.getBoundingClientRect().top,
        1
      );
    });
    cy.contains('[role="tab"]', 'Write').click();
    cy.get(input)
      .first()
      .should('have.value', source.replace('Footpath', '**Footpath**'));
  });

  it('preserves a failed publication and retries exploration without publishing twice', () => {
    visitComments();
    let publications = 0;
    let explorations = 0;
    cy.intercept({ method: 'POST', pathname: '/api/v1/comments' }, request => {
      publications += 1;
      request.reply({
        statusCode: publications === 1 ? 500 : 200,
        delay: 500,
        body: publications === 1 ? {} : COMMENT
      });
    }).as('publish');
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/42/cavers/1' },
      request => {
        explorations += 1;
        request.reply({
          statusCode: explorations === 1 ? 500 : 200,
          delay: 500,
          body: {}
        });
      }
    ).as('explore');

    cy.get('[data-testid="create-comment"]').click();
    fillComment();
    cy.get('[data-testid="comment-mark-explored"]')
      .should('not.be.checked')
      .check();
    submitComment();
    cy.get('[data-testid="comment-form"]').should(
      'have.attr',
      'aria-busy',
      'true'
    );
    cy.get('[data-testid="create-comment"]').should('be.disabled');
    cy.wait('@publish');
    cy.get('[data-testid="comment-title"] input').should(
      'have.value',
      COMMENT.title
    );
    cy.get('[data-testid="comment-body"] textarea')
      .first()
      .should('have.value', COMMENT.body);
    cy.get('[data-testid="comment-mark-explored"]').should('be.checked');
    cy.get('@explore.all').should('have.length', 0);
    submitComment();
    cy.wait('@publish');
    cy.wait('@explore');
    cy.get('[data-testid="comment-form"]').should('not.exist');
    cy.get('[data-testid="app-snackbar"]')
      .should('have.length', 1)
      .and(
        'contain',
        'Comment published, but the entrance could not be added to your explored entrances.'
      );
    cy.get('[id="comments"]').should('not.contain', 'Comment published');
    cy.viewport(390, 844);
    cy.get('[data-testid="app-snackbar"]')
      .should('be.visible')
      .then(snackbar => {
        const bounds = snackbar[0].getBoundingClientRect();
        expect(bounds.left).to.be.at.least(0);
        expect(bounds.right).to.be.at.most(390);
      });
    cy.get('[data-testid="app-snackbar"]').within(() => {
      cy.get('button[aria-label="Close"]').should('be.visible');
      cy.contains('button', 'Retry adding').click();
    });
    cy.contains('button', 'Retry adding').should('be.disabled');
    cy.wait('@explore');
    cy.contains('button', 'Retry adding').should('not.exist');
    cy.get('[data-testid="app-snackbar"]')
      .should('have.length', 1)
      .and('contain', 'Entrance added to your explored entrances.');
    cy.get('@publish.all').should('have.length', 2);
  });

  it('shows an existing exploration without an add option', () => {
    visitComments({ isExplored: true });
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/comments' },
      { body: COMMENT }
    ).as('publish');
    cy.get('[data-testid="create-comment"]').click();
    cy.contains('Already in my explored entrances').should('be.visible');
    cy.get('[data-testid="comment-mark-explored"]').should('not.exist');
    cy.get('[data-testid="comment-form"] button[type="submit"]').should(
      'have.text',
      'Publish my comment'
    );
    fillComment();
    submitComment();
    cy.wait('@publish');
    cy.get('[data-testid="app-snackbar"]')
      .should('have.length', 1)
      .and('contain', 'Comment published.');
    cy.get('[id="comments"]').should('not.contain', 'Comment published.');
  });

  it('keeps a failed edit open and shows no exploration information when editing', () => {
    visitComments({ isExplored: true, comments: [COMMENT] });
    cy.intercept(
      { method: 'PATCH', pathname: '/api/v1/comments/12' },
      { statusCode: 500, delay: 500, body: {} }
    ).as('save');
    cy.get('button[aria-label="Edit"]').last().click();
    cy.get('[data-testid="comment-form"]').within(() => {
      cy.get('[data-testid="comment-mark-explored"]').should('not.exist');
      cy.contains('Already in my explored entrances').should('not.exist');
      cy.get('[data-testid="comment-body"] textarea').first().clear();
      cy.get('[data-testid="comment-body"] textarea')
        .first()
        .type('Corrected notes.');
      cy.get('button[type="submit"]').should('have.text', 'Save').click();
    });
    cy.wait('@save');
    cy.get('[data-testid="comment-body"] textarea')
      .first()
      .should('have.value', 'Corrected notes.');
  });
});
