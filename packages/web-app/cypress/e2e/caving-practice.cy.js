const goal = { id: 21, name: 'Gouffre Étoilé', latitude: 45.5, longitude: 6.5 };
const hidden = {
  id: 22,
  name: 'Secret',
  latitude: null,
  longitude: null,
  isSensitive: true
};
const visited = { id: 23, name: 'Cascade', latitude: 45.51, longitude: 6.51 };
const visit = path =>
  cy.visit(path, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      win.localStorage.setItem('grottocenter_showGoals', 'false');
      win.localStorage.setItem('grottocenter_showExploredCaves', 'false');
    }
  });
const mockProfile = ({
  id = 1,
  goals = [goal, hidden],
  visits = [visited],
  organizations = []
} = {}) => {
  const profile = {
    id,
    nickname: 'Caver',
    type: 'CAVER',
    groups: [],
    organizations,
    documents: [],
    goalEntrances: goals,
    exploredEntrances: visits
  };
  cy.intercept({ method: 'GET', pathname: `/api/v1/cavers/${id}` }, req =>
    req.reply({ body: profile })
  ).as('profile');
  return profile;
};
const markers = status => cy.get(`.${status}-badge`);

describe('Caving practice', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept('GET', '**/api/v1/account', {
      body: { id: 1, nickname: 'Caver', language: 'eng' }
    });
    cy.intercept('GET', '**/api/v1/account/personal-markers', { body: [] });
    cy.intercept('GET', '**/api/v1/geoloc/**', { body: [] });
  });

  it('opens the empty page from the user menu and preserves old bookmarks', () => {
    cy.loginAs();
    mockProfile({ goals: [], visits: [] });
    visit('/account');
    cy.get('[aria-controls="menu-appbar"]', { timeout: 20000 }).click();
    cy.get('#menu-appbar a').then(links => {
      expect([...links].slice(0, 3).map(link => link.pathname)).to.deep.equal([
        '/ui/account',
        '/ui/caving-practice',
        '/ui/contributions'
      ]);
    });
    cy.get('#menu-appbar a[href="/ui/caving-practice"]').click();
    cy.contains('h1', 'My caving practice').should('be.visible');
    cy.contains('#goals [role="alert"]', 'No goals yet').should('be.visible');
    cy.contains(
      '#related-caves [role="alert"]',
      'No visited entrances yet'
    ).should('be.visible');
    cy.get('#goals button[aria-label="Add a goal"]')
      .should('be.enabled')
      .and('have.text', 'Add')
      .and('have.css', 'text-transform', 'uppercase');
    cy.get('#related-caves button[aria-label="Add a visited entrance"]').should(
      'have.text',
      'Add'
    );
    cy.get('#organizations').next().should('have.id', 'goals');
    cy.contains('Your goals are visible').should('not.exist');
    cy.get('[data-testid="practice-map"]').should('not.exist');
    visit('/account?tab=activities');
    cy.location('pathname').should('eq', '/ui/caving-practice');
  });

  it('adds a goal from the global search and removes it without a visit', () => {
    cy.viewport(1280, 900);
    cy.loginAs();
    const profile = mockProfile({ goals: [], visits: [] });
    cy.intercept('POST', '**/api/v1/advanced-search', {
      results: [goal],
      totalResults: 1,
      totalEntities: 1,
      page: 1
    }).as('search');
    const path = '**/api/v1/entrances/21/cavers/1/practice';
    cy.intercept('PUT', path, req => {
      profile.goalEntrances = [goal];
      req.reply({ statusCode: 204 });
    }).as('addGoal');
    cy.intercept('DELETE', path, req => {
      profile.goalEntrances = [];
      req.reply({ statusCode: 204 });
    }).as('removeGoal');
    visit('/caving-practice');
    cy.get('[data-testid="add-goal"]').click();
    cy.get('#goals input[placeholder="Entrance name"]').type('Gouffre{enter}');
    cy.wait('@search');
    cy.contains('tr', 'Gouffre Étoilé').find('input[type="checkbox"]').check();
    cy.contains('button', 'Mark as a goal').click();
    cy.wait('@addGoal')
      .its('request.body')
      .should('deep.equal', { status: 'goal' });
    cy.get('#goals button[aria-label*="Gouffre"]').click();
    cy.contains('[role="menuitem"]', 'Remove from goals').click();
    cy.wait('@removeGoal');
    cy.contains('No goals yet').should('be.visible');
    cy.contains('#related-caves', 'Gouffre Étoilé').should('not.exist');
    cy.get('@addGoal.all').should('have.length', 1);
  });

  it('filters both lists locally, keeps sensitive records off the map and undoes a move', () => {
    cy.loginAs();
    const profile = mockProfile();
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/21/cavers/1/practice' },
      req => {
        const moved = req.body.status === 'explored';
        profile.goalEntrances = moved ? [hidden] : [goal, hidden];
        profile.exploredEntrances = moved ? [visited, goal] : [visited];
        req.reply({ statusCode: 204 });
      }
    ).as('update');
    visit('/caving-practice');
    cy.wait('@profile');
    markers('goal').should('have.length', 1);
    markers('goal')
      .find('path')
      .first()
      .should('have.css', 'fill', 'rgb(239, 108, 0)');
    markers('visited').should('have.length', 1);
    cy.screenshot('caving-practice-desktop', { capture: 'fullPage' });
    cy.contains('#goals a', 'Gouffre Étoilé')
      .contains('#21')
      .should('be.visible')
      .and('have.css', 'font-size', '11px')
      .and('have.css', 'line-height', '13.2px');
    cy.contains('#related-caves a', 'Cascade')
      .contains('#23')
      .should('be.visible');
    cy.get('#goals input').type('#2');
    cy.contains('#goals h2', '0 of 2').should('exist');
    cy.get('#goals input').type('1');
    cy.contains('#goals a', 'Gouffre Étoilé').should('be.visible');
    cy.get('#goals input').clear();
    cy.get('#goals input').type('ETOILE');
    cy.contains('#goals h2', '1 of 2').should('exist');
    markers('goal')
      .invoke('attr', 'style')
      .as('goalPosition', { type: 'static' });
    cy.get('#related-caves input').type('99');
    markers('visited').should('not.exist');
    markers('goal').should('have.length', 1);
    cy.get('@goalPosition').then(position =>
      markers('goal').should('have.attr', 'style', position)
    );
    cy.get(
      '[data-testid="practice-map"] button[aria-label="Fit results"]'
    ).click();
    cy.get('@goalPosition').then(position =>
      markers('goal').should('not.have.attr', 'style', position)
    );
    cy.contains('#related-caves', 'No results').should('exist');
    cy.get('#related-caves button[aria-label="Clear"]').click();
    cy.get('#goals input').clear();
    cy.get('#goals input').type('22');
    cy.contains('#goals', 'Secret').should('be.visible');
    markers('goal').should('not.exist');
    cy.get('#goals button[aria-label="Clear"]').click();
    cy.get('@profile.all').should('have.length', 1);
    cy.get('[data-tour="data-control-toggle"]').click();
    cy.get('input[name="visitedEntrances"]').uncheck();
    markers('visited').should('not.exist');
    cy.get('input[name="visitedEntrances"]').check();
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.get('#goals button[aria-label*="Gouffre"]').click();
    cy.contains('[role="menuitem"]', 'Mark as visited').click();
    cy.wait('@update')
      .its('request.body')
      .should('deep.equal', { status: 'explored' });
    cy.contains('#related-caves', 'Gouffre Étoilé').should('exist');
    markers('visited').should('have.length', 2);
    cy.contains('button', 'Undo').click();
    cy.wait('@update')
      .its('request.body')
      .should('deep.equal', { status: 'goal' });
    cy.contains('#goals', 'Gouffre Étoilé').should('exist');
    markers('goal').should('have.length', 1);
  });

  it('keeps the previous status and allows a retry after an unavailable goal on mobile', () => {
    cy.viewport(360, 820);
    cy.loginAs();
    mockProfile();
    cy.intercept('PUT', '**/api/v1/entrances/23/cavers/1/practice', {
      statusCode: 503,
      body: { code: 'E_GOALS_UNAVAILABLE' }
    }).as('unavailable');
    visit('/caving-practice');
    cy.get('#related-caves button[aria-label*="Cascade"]').should('be.visible');
    cy.screenshot('caving-practice-mobile', { capture: 'fullPage' });
    cy.get('#related-caves button[aria-label*="Cascade"]').click();
    cy.contains('[role="menuitem"]', 'Move back to goals').click();
    cy.wait('@unavailable');
    cy.contains('Goals are temporarily unavailable.').should('be.visible');
    cy.focused().should('have.attr', 'aria-label', 'Change status for Cascade');
    cy.get('#related-caves button[aria-label*="Cascade"]').should('be.enabled');
    cy.document().then(doc =>
      expect(doc.documentElement.scrollWidth).to.be.at.most(360)
    );
  });

  it('opens a goals-only public profile on mobile without management actions', () => {
    cy.viewport(360, 820);
    mockProfile({ id: 42, visits: [] });
    visit('/persons/42');
    cy.get('[data-testid="page-tab-activities"]', { timeout: 20000 }).click();
    cy.contains('#goals', 'Gouffre Étoilé').should('be.visible');
    cy.get('[data-testid="add-goal"]').should('not.exist');
    cy.contains('#related-caves', 'Visited entrances').should('be.visible');
    cy.get('#related-caves button[aria-expanded]').should(
      'have.attr',
      'aria-expanded',
      'false'
    );
    cy.get('#organizations button[aria-expanded]').should(
      'have.attr',
      'aria-expanded',
      'false'
    );
    cy.get('button[aria-label*="Change status"]').should('not.exist');
    markers('goal').should('have.length', 1);
    cy.document().then(doc =>
      expect(doc.documentElement.scrollWidth).to.be.at.most(360)
    );
  });

  it('maps only active memberships with coordinates and opens their own sheets', () => {
    cy.loginAs();
    const club = { id: 55, name: 'Speleo Club', type: 'CLUB' };
    mockProfile({
      goals: [],
      visits: [],
      organizations: [
        club,
        { id: 56, name: 'Unknown' },
        { id: 57, name: 'Removed', isDeleted: true }
      ]
    });
    cy.intercept('GET', '**/api/v1/organizations/55', {
      body: { ...club, latitude: 45, longitude: 6 }
    }).as('club');
    cy.intercept('GET', '**/api/v1/organizations/56', {
      body: { id: 56, latitude: null, longitude: null }
    });
    cy.intercept('GET', '**/api/v1/organizations/57', { statusCode: 404 }).as(
      'deleted'
    );
    visit('/caving-practice');
    const pin = '.leaflet-marker-icon[aria-label*="Speleo Club"]';
    cy.get(pin).should('be.visible');
    cy.get('.leaflet-marker-icon').should('have.length', 1);
    cy.window().then(win => cy.stub(win, 'open').as('openClub'));
    cy.get(pin).click();
    cy.get('@openClub').should(
      'have.been.calledWith',
      '/ui/organizations/55',
      '_blank'
    );
    cy.get('[data-tour="data-control-toggle"]').focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get('input[name="organizations"]')
      .should('be.focused')
      .and('be.checked');
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get(pin).should('not.exist');
    cy.get('button[aria-label="Fit results"]').should('be.disabled');
    cy.get('input[name="organizations"]').check();
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.get(pin).should('be.visible');
    cy.get('@club.all').should('have.length', 1);
    cy.get('@deleted.all').should('have.length', 0);
  });

  it('shows three independent layers with no counts on mobile', () => {
    cy.viewport(360, 820);
    cy.loginAs();
    const club = { id: 55, name: 'Speleo Club' };
    mockProfile({ organizations: [club] });
    cy.intercept('GET', '**/api/v1/organizations/55', {
      body: { ...club, latitude: 45.505, longitude: 6.495 }
    });
    visit('/caving-practice');
    cy.get('.leaflet-marker-icon').should('have.length', 3);
    cy.get('[data-tour="data-control-toggle"]').click();
    cy.get('input[name="organizations"]').should('be.checked');
    cy.get('input[name="goals"]').should('be.checked');
    cy.get('input[name="visitedEntrances"]').should('be.checked');
    cy.get('input[name="goals"]')
      .closest('section')
      .should('not.contain', '1')
      .and('not.contain', '2');
    cy.screenshot('practice-map-layers', { capture: 'viewport' });
    cy.get('input[name="goals"]').uncheck();
    cy.get('.leaflet-marker-icon').should('have.length', 2);
    cy.get('input[name="organizations"]').uncheck();
    markers('visited').should('have.length', 1);
    cy.get('.leaflet-marker-icon').should('have.length', 1);
  });

  it('refreshes goals and visits when the browser restores the general map', () => {
    cy.loginAs();
    const profile = mockProfile({ goals: [], visits: [] });
    visit('/map/45.5,6.5,13');
    cy.get('[data-tour="data-control-toggle"]', { timeout: 20000 }).click();
    cy.get('input[name="goals"]').check();
    cy.get('input[name="visitedEntrances"]').check();
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.wait('@profile');

    // Simulate updates made on the entrance page while the map was suspended.
    const showPage = persisted =>
      cy.window().then(win => {
        win.dispatchEvent(
          new win.PageTransitionEvent('pageshow', { persisted })
        );
      });
    showPage(false);
    cy.then(() => {
      profile.goalEntrances = [goal];
    });
    showPage(true);
    cy.wait('@profile');
    markers('goal').should('be.visible');
    markers('visited').should('not.exist');

    cy.then(() => {
      profile.goalEntrances = [];
      profile.exploredEntrances = [goal];
    });
    showPage(true);
    cy.wait('@profile');
    markers('visited').should('be.visible');
    markers('goal').should('not.exist');

    cy.then(() => {
      profile.exploredEntrances = [];
    });
    showPage(true);
    cy.wait('@profile');
    markers('visited').should('not.exist');
    cy.get('@profile.all').should('have.length', 4);
  });

  it('independently toggles both personal layers on the general map', () => {
    cy.loginAs();
    mockProfile();
    visit('/map/45.5,6.5,13');
    cy.get('[data-tour="data-control-toggle"]', { timeout: 20000 }).click();
    cy.contains('My visited entrances').should('be.visible');
    cy.get('input[name="goals"]').check();
    markers('goal').should('have.length', 1);
    markers('visited').should('not.exist');
    cy.get('input[name="visitedEntrances"]').check();
    markers('visited').should('have.length', 1);
    markers('goal').should('have.length', 1);
    cy.get('input[name="goals"]').uncheck();
    markers('goal').should('not.exist');
    cy.press(Cypress.Keyboard.Keys.ESC);
    markers('visited').should('have.length', 1).and('not.have.attr', 'title');
    markers('visited').trigger('mouseover');
    cy.get('.leaflet-tooltip')
      .should('have.length', 1)
      .and('contain', visited.name);
  });
});
