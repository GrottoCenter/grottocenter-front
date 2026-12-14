const alice = {
  id: 42,
  nickname: 'Alice',
  language: 'fra',
  groups: [
    { id: 2, name: 'Moderator' },
    { id: 5, name: 'Leader' }
  ],
  avatarUrl: '/test-participant-avatar.jpg'
};
const bob = {
  id: 43,
  nickname: 'Bob',
  language: '000',
  groups: [],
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

const visit = (path, locale = 'en') => {
  cy.visit(path, {
    onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', locale)
  });
};

const participant = () => cy.get('[data-testid="message-participant"]');
const dialog = () => cy.get('[role="dialog"]');
const button = label => cy.contains('button', label);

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
  });

  it('localizes a conversation profile on direct entry with an empty thread', () => {
    cy.viewport(1280, 900);
    stubConversation(71, alice);
    visit('/messages/71', 'fr');
    participant().within(() => {
      cy.get('a[href="/ui/persons/42"]').should('have.text', 'Alice');
      cy.get('img').should('have.attr', 'src', alice.avatarUrl);
      cy.get('[aria-label="Rôles"]').should('exist');
      cy.get('[data-testid="role-chip-Moderator"]').should(
        'contain.text',
        'Modérateur'
      );
      cy.get('[data-testid="role-chip-Leader"]').should('be.visible');
      cy.contains(/Langue préférée\s*:\s*français/).should('be.visible');
    });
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

  it('shows a selected recipient, retains the draft through changes and errors, and opens the sent thread', () => {
    cy.viewport(390, 844);
    let releaseProfile;
    const profileReady = new Cypress.Promise(resolve => {
      releaseProfile = resolve;
    });
    cy.intercept('POST', '**/api/v1/search', req => {
      req.reply({ results: req.body.query === 'Bob' ? [bob] : [alice] });
    });
    cy.intercept('GET', '**/api/v1/cavers/42', req =>
      profileReady.then(() => req.reply({ body: { ...alice, type: 'CAVER' } }))
    );
    cy.intercept('GET', '**/api/v1/cavers/43', {
      body: { ...bob, type: 'CAVER' }
    });
    cy.intercept('POST', '**/api/v1/messages', {
      statusCode: 500,
      body: { message: 'Unexpected failure' }
    });
    visit('/messages');
    cy.get('button[aria-label="New Message"]').click();
    dialog().find('input[role="combobox"]').type('Alice');
    cy.contains('[role="option"]', 'Alice').click();
    dialog().find('[role="status"]').should('contain.text', 'Loading');
    cy.then(() => releaseProfile());
    participant().should('contain.text', 'Preferred language: French');
    cy.get('[data-testid="role-chip-Moderator"]').should('be.visible');
    dialog().find('textarea:not([aria-hidden])').type('My first message');

    button('Change recipient').click();
    participant().should('not.exist');
    dialog().find('input[role="combobox"]').type('Bob');
    cy.contains('[role="option"]', 'Bob').click();
    participant().should('contain.text', 'Bob').and('contain.text', 'BO');
    participant().find('[data-testid^="role-chip-"]').should('not.exist');
    participant().should('not.contain.text', 'Preferred language');
    dialog()
      .find('textarea:not([aria-hidden])')
      .should('have.value', 'My first message');
    button('Send').click();
    dialog().contains('Failed to send message.').should('be.visible');
    dialog()
      .find('textarea:not([aria-hidden])')
      .should('have.value', 'My first message');

    cy.intercept('POST', '**/api/v1/messages', {
      body: { ...ownMessage, conversation: 73 }
    }).as('send');
    stubConversation(73, bob, [{ ...ownMessage, body: 'My first message' }]);
    button('Send').click();
    cy.wait('@send').its('request.body').should('deep.equal', {
      recipientId: 43,
      body: 'My first message'
    });
    cy.location('pathname').should('eq', '/ui/messages/73');
    participant().contains('a', 'Bob').should('be.visible');
    cy.contains('My first message').should('be.visible');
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
    });
    visit('/persons/42');
    cy.get('button[aria-label="Message this caver"]').click();
    cy.location('search').should('eq', '?composeTo=42');
    participant()
      .should('contain.text', 'Alice')
      .and('contain.text', 'Preferred language: French');
    dialog().find('[data-testid="role-chip-Moderator"]').should('be.visible');
    button('Cancel').click();
    cy.location('search').should('eq', '');

    cy.intercept('GET', '**/api/v1/cavers/44', { statusCode: 404, body: {} });
    visit('/messages?composeTo=44');
    dialog()
      .contains('This person cannot receive messages.')
      .should('be.visible');
    dialog().find('textarea').should('not.exist');
    button('Change recipient').click();
    dialog().find('input[role="combobox"]').should('be.focused');
  });
});
