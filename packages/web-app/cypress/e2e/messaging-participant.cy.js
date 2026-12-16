const alice = {
  id: 42,
  nickname: 'Alice',
  language: 'fra',
  groups: [
    { id: 2, name: 'Moderator' },
    { id: 3, name: 'User' },
    { id: 5, name: 'Leader' }
  ],
  avatarUrl: '/test-participant-avatar.jpg'
};
const bob = {
  id: 43,
  nickname: 'Bob',
  language: '000',
  groups: [{ id: 3, name: 'User' }],
  avatarUrl: null
};
const ownMessage = {
  id: 99,
  body: 'Hello from me',
  dateSent: '2026-12-01T10:00:00Z',
  caverSender: { id: 1, nickname: 'TestCaver' }
};

const conversationsUrl = '/api/v1/messages/conversations';
const stubConversation = (id, otherParticipant, messages = []) => {
  cy.intercept('GET', `**${conversationsUrl}/${id}?*`, {
    body: { messages, otherParticipant }
  });
};

const visit = (path, { locale = 'en', prepareWindow } = {}) => {
  cy.visit(path, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', locale);
      prepareWindow?.(win);
    }
  });
};

const participant = () => cy.get('[data-testid="message-participant"]');
const dialog = () => cy.get('[data-testid="message-recipient-search"]');
const button = label => cy.contains('button', label);
const composer = () => cy.get('textarea[placeholder="Type a message..."]');
// The dev server's React Query Devtools toggle covers this corner.
const sendMessage = () =>
  cy
    .get('button[aria-label="Send"]')
    .should('be.enabled')
    .click({ force: true });

const expectHeaderLayout = language => {
  participant().should($header => {
    const header = $header[0];
    const name = header.querySelector('h1, h2').getBoundingClientRect();
    const badge = header
      .querySelector('[data-testid="role-chip-Moderator"]')
      .getBoundingClientRect();
    const languageLine = [...header.querySelectorAll('p')].find(element =>
      element.textContent.includes(language)
    );
    expect(languageLine, 'preferred language').to.be.instanceOf(
      header.ownerDocument.defaultView.HTMLParagraphElement
    );
    const bounds = languageLine.getBoundingClientRect();
    expect(badge.top).to.be.lessThan(name.bottom);
    expect(badge.left).to.be.at.least(name.right);
    expect(bounds.top).to.be.at.least(Math.max(badge.bottom, name.bottom));
    expect(bounds.left).to.equal(name.left);
  });
};

describe('Messaging participant profiles', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.loginAs();
    cy.intercept('GET', 'https://fonts.googleapis.com/**', {
      headers: { 'content-type': 'text/css' },
      body: ''
    });
    cy.intercept('GET', '/test-participant-avatar.jpg', {
      fixture: 'panorama-preview.jpg'
    });
    cy.intercept('GET', `**${conversationsUrl}?*`, {
      body: { conversations: [] }
    });
    cy.intercept('GET', `**${conversationsUrl}/archived?*`, {
      body: { conversations: [] }
    });
  });

  it('localizes a conversation profile on direct entry with an empty thread', () => {
    cy.viewport(1280, 900);
    stubConversation(71, alice);
    visit('/messages/71', { locale: 'fr' });
    participant().within(() => {
      cy.get('a[href="/ui/persons/42"]').should('have.text', 'Alice');
      cy.get('img').should('have.attr', 'src', alice.avatarUrl);
      cy.get('[aria-label="Rôles"]').should('exist');
      cy.get('[data-testid="role-chip-Moderator"]').should(
        'contain.text',
        'Modérateur'
      );
      cy.get('[data-testid="role-chip-Leader"]').should('be.visible');
      cy.get('[data-testid="role-chip-User"]').should('not.exist');
      cy.contains(/Langue préférée\s*:\s*français/).should('be.visible');
    });
    expectHeaderLayout('français');
  });

  it('shows accessible compact roles on mobile and updates them when changing threads', () => {
    cy.viewport(390, 844);
    stubConversation(71, alice, [ownMessage]);
    stubConversation(72, null, [ownMessage]);
    cy.intercept('GET', `**${conversationsUrl}/archived?*`, {
      body: {
        conversations: [
          {
            id: 72,
            unreadCount: 0,
            dateInscription: ownMessage.dateSent,
            otherParticipant: bob
          }
        ]
      }
    });
    visit('/messages/71');
    cy.contains(ownMessage.body).should('be.visible');
    expectHeaderLayout('Preferred language: French');
    participant().find('[role="img"][aria-label="Moderator"]').as('role');
    cy.get('@role').should('have.attr', 'tabindex', '0').and('have.text', '');
    cy.get('@role').focus();
    cy.get('[role="tooltip"]').should('contain.text', 'Moderator');
    cy.document().its('documentElement.scrollWidth').should('be.at.most', 390);

    cy.get('button[aria-label="Go back"]').click();
    cy.contains('[role="tab"]', 'Archived').click();
    cy.contains('Bob').click();
    cy.location('pathname').should('eq', '/ui/messages/72');
    cy.contains('h1', 'Conversation details').should('be.visible');
    participant().should('not.exist');
  });

  [
    ['existing conversation', '/messages/71'],
    ['first message', '/messages?composeTo=42']
  ].forEach(([mode, path]) => {
    it(`fits the ${mode} above the mobile keyboard when the viewport shifts`, () => {
      cy.viewport(390, 844);
      stubConversation(71, alice, [ownMessage]);
      cy.intercept('GET', '**/api/v1/cavers/42', {
        body: { ...alice, type: 'CAVER' }
      });
      visit(path, {
        prepareWindow: win => {
          const viewport = Object.assign(new win.EventTarget(), {
            height: 844,
            offsetTop: 0,
            width: 390,
            offsetLeft: 0,
            scale: 1
          });
          Object.defineProperty(win, 'visualViewport', {
            configurable: true,
            value: viewport
          });
        }
      });

      composer().should('have.css', 'font-size', '16px').type('A draft');
      cy.window().then(win => {
        const { visualViewport } = win;
        visualViewport.height = 460;
        visualViewport.dispatchEvent(new win.Event('resize'));
        visualViewport.offsetTop = 100;
        visualViewport.dispatchEvent(new win.Event('scroll'));
      });
      cy.get('header').should(([appBar]) => {
        expect(appBar.getBoundingClientRect().top).to.be.closeTo(100, 1);
      });
      participant().should(([recipient]) => {
        const { top, bottom } = recipient.getBoundingClientRect();
        expect(top).to.be.at.least(100);
        expect(bottom).to.be.lessThan(560);
      });
      cy.get('button[aria-label="Send"]').should(([send]) => {
        expect(send.getBoundingClientRect().bottom).to.be.at.most(560);
      });

      composer().blur();
      cy.window().then(win => {
        const { visualViewport } = win;
        visualViewport.height = 844;
        visualViewport.offsetTop = 0;
        visualViewport.dispatchEvent(new win.Event('resize'));
      });
      cy.get('header').should(([appBar]) => {
        expect(appBar.getBoundingClientRect().top).to.be.closeTo(0, 1);
      });
      composer().should('have.value', 'A draft');
      cy.get('button[aria-label="Go back"]').click();
      cy.document().should(document => {
        expect(
          document.documentElement.style.getPropertyValue(
            '--messages-viewport-height'
          )
        ).to.equal('');
      });
    });
  });

  it('retains the draft after an error and reopens the thread after sending', () => {
    cy.viewport(390, 844);
    cy.clock(Date.now(), ['Date']);
    let conversationCreated = false;
    cy.intercept('GET', `**${conversationsUrl}?limit=50&skip=0`, req => {
      req.reply({
        conversations: conversationCreated
          ? [{ id: 73, otherParticipant: bob }]
          : []
      });
    });
    let releaseProfile;
    const profileReady = new Cypress.Promise(resolve => {
      releaseProfile = resolve;
    });
    cy.intercept('POST', '**/api/v1/search', { body: { results: [bob] } });
    cy.intercept('GET', '**/api/v1/cavers/43', req =>
      profileReady.then(() => req.reply({ body: { ...bob, type: 'CAVER' } }))
    );
    cy.intercept('POST', '**/api/v1/messages', {
      statusCode: 500,
      body: { message: 'Unexpected failure' }
    }).as('sendFailure');
    visit('/messages');
    cy.get('button[aria-label="New Message"]').click();
    dialog().find('input[role="combobox"]').type('Bob');
    cy.contains('[role="option"]', 'Bob').click();
    cy.location('search').should('eq', '?composeTo=43');
    dialog().should('not.exist');
    cy.get('[role="status"]').should('contain.text', 'Loading');
    cy.then(() => releaseProfile());
    participant().should('contain.text', 'Bob').and('contain.text', 'BO');
    participant().find('[data-testid^="role-chip-"]').should('not.exist');
    participant()
      .contains('Preferred language: not specified')
      .should('be.visible');
    cy.get('button[aria-label="Change recipient"]').should('not.exist');
    composer().type('My first message');
    sendMessage();
    cy.wait('@sendFailure');
    cy.contains('[role="alert"]', 'Failed to send message.').should(
      'be.visible'
    );
    cy.get('[data-testid="app-snackbar"]').should('not.exist');
    composer().should('have.value', 'My first message');

    cy.intercept('POST', '**/api/v1/messages', {
      statusCode: 429,
      body: {}
    }).as('sendRateLimited');
    sendMessage();
    cy.wait('@sendRateLimited');
    cy.contains('[role="alert"]', 'Too many requests').should('be.visible');
    cy.get('[data-testid="app-snackbar"]').should('not.exist');
    composer().should('have.value', 'My first message');

    cy.intercept('POST', '**/api/v1/messages', req => {
      conversationCreated = true;
      req.reply({ body: { ...ownMessage, conversation: 73 } });
    }).as('send');
    stubConversation(73, bob, [{ ...ownMessage, body: 'My first message' }]);
    sendMessage();
    cy.wait('@send').its('request.body').should('deep.equal', {
      recipientId: 43,
      body: 'My first message'
    });
    cy.location('pathname').should('eq', '/ui/messages/73');
    participant().contains('a', 'Bob').should('be.visible');
    participant()
      .contains('Preferred language: not specified')
      .should('be.visible');
    cy.contains('My first message').should('be.visible');

    cy.get('button[aria-label="Go back"]').click();
    cy.get('button[aria-label="New Message"]').click();
    dialog().find('input[role="combobox"]').type('Bob');
    cy.contains('[role="option"]', 'Bob').click();
    cy.location('pathname').should('eq', '/ui/messages/73');
    cy.contains('My first message').should('be.visible');
  });

  it('opens an existing archived conversation beyond the first page', () => {
    cy.viewport(1280, 900);
    cy.intercept('POST', '**/api/v1/search', { body: { results: [alice] } });
    cy.intercept('GET', '**/api/v1/cavers/42', {
      body: { ...alice, type: 'CAVER' }
    });
    cy.intercept('GET', `**${conversationsUrl}/archived?limit=50&skip=0`, {
      headers: { 'Content-Range': 'conversations 0-49/51' },
      body: {
        conversations: Array.from({ length: 50 }, (_, index) => ({
          id: 100 + index,
          otherParticipant: { id: 100 + index }
        }))
      }
    });
    cy.intercept('GET', `**${conversationsUrl}/archived?limit=50&skip=50`, {
      body: { conversations: [{ id: 71, otherParticipant: alice }] }
    });
    stubConversation(71, alice, [ownMessage]);
    visit('/messages');
    button('New Message').click();
    dialog().find('input[role="combobox"]').type('Alice');
    cy.contains('[role="option"]', 'Alice').click();
    cy.location('pathname').should('eq', '/ui/messages/71');
    cy.contains(ownMessage.body).should('be.visible');
    composer().should('be.visible');
  });

  it('preloads the recipient from a public profile and offers a way out for unavailable recipients', () => {
    cy.viewport(1280, 900);
    cy.intercept('GET', '**/api/v1/cavers/42', {
      body: {
        ...alice,
        type: 'CAVER',
        documents: [],
        organizations: [],
        exploredEntrances: []
      }
    }).as('profile');
    visit('/persons/42');
    cy.wait('@profile');
    cy.get('[data-testid="action-message"]').click();
    cy.location('search').should('eq', '?composeTo=42');
    participant()
      .should('contain.text', 'Alice')
      .and('contain.text', 'Preferred language: French');
    dialog().should('not.exist');
    participant()
      .find('[data-testid="role-chip-Moderator"]')
      .should('be.visible');
    composer().should('be.visible');
    cy.get('button[aria-label="Go back"]').click();
    cy.location('search').should('eq', '');

    cy.intercept('GET', '**/api/v1/cavers/44', { statusCode: 404, body: {} });
    visit('/messages?composeTo=44');
    cy.contains('This person cannot receive messages.').should('be.visible');
    composer().should('not.exist');
    cy.get('button[aria-label="Go back"]').click();
    cy.location('search').should('eq', '');
    button('New Message').click();
    dialog().find('input[role="combobox"]').should('be.focused');
  });
});
