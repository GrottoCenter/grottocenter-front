const STORAGE_KEY = 'grottocenter_personalMarkers_v1_1';
const icon = () => cy.get('[data-testid="personal-marker-icon"]');
const map = () => cy.get('[data-testid="map-container"]').children().first();
const readMarkers = win =>
  JSON.parse(win.localStorage.getItem(STORAGE_KEY) ?? '{"markers":[]}').markers;

const visitMap = ({ zoom = 13, userId = 1 } = {}) => {
  if (userId !== null) cy.loginAs({ id: userId });
  else cy.then(() => localStorage.removeItem('grottocenter_token'));
  cy.visit(`/map/45.5,6.5,${zoom}`, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      win.localStorage.setItem(
        'grottocenter_selectedLayers',
        JSON.stringify({
          entrances: false,
          networks: false,
          organizations: false,
          massifs: false
        })
      );
    }
  });
  map().should('be.visible');
  cy.get('[data-testid="map-location-control"]', { timeout: 20000 }).should(
    'be.visible'
  );
};

const placeMarker = () => {
  map().rightclick('center');
  cy.get('[data-testid="personal-marker-place"]').click();
  icon().should('have.length', 1).and('be.visible');
  icon().find('path[fill="#E74C3C"]').should('have.length', 1);
  icon().parent().should('have.attr', 'title', 'Personal marker');
};

const convertMarker = () => {
  icon().parent().click();
  cy.get('[data-testid="personal-marker-convert"]').click();
  cy.location('pathname').should('eq', '/ui/entity/add/entrance');
};

describe('Personal markers', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/geoloc/**' },
      { body: [] }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: { languages: [{ id: 'eng', part1: 'en', refName: 'English' }] } }
    );
    cy.intercept({ method: 'GET', pathname: '/api/v1/licenses' }, { body: [] });
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/caves' },
      { body: { id: 7 } }
    ).as('createCave');
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/entrances' },
      { body: { id: 42, latitude: 45.5, longitude: 6.5 } }
    ).as('createEntrance');
  });

  [1280, 390].forEach(width => {
    it(`persists at low zoom with all public layers off and deletes offline (${width}px)`, () => {
      cy.viewport(width, 844);
      visitMap({ zoom: 8 });
      placeMarker();
      cy.get('@createEntrance.all').should('have.length', 0);
      cy.get('@createCave.all').should('have.length', 0);
      cy.window().should(win => expect(readMarkers(win)).to.have.length(1));
      cy.reload();
      icon().should('have.length', 1);
      cy.window().then(win => win.dispatchEvent(new Event('offline')));
      icon().parent().click();
      cy.get('[data-testid="personal-marker-convert"]').should(
        'have.attr',
        'aria-disabled',
        'true'
      );
      cy.get('[data-testid="personal-marker-delete"]').should(([item]) => {
        const rect = item.getBoundingClientRect();
        const menuRect = item.closest('[role="menu"]').getBoundingClientRect();
        expect(rect.left).to.be.at.least(0);
        expect(rect.right).to.be.at.most(width);
        expect(rect.height).to.be.at.least(44);
        expect(rect.bottom).to.be.closeTo(menuRect.bottom, 0.5);
      });
      cy.screenshot(`personal-markers-${width}`, { capture: 'viewport' });
      cy.get('[data-testid="personal-marker-delete"]').click();
      icon().should('not.exist');
      cy.window().should(win => expect(readMarkers(win)).to.have.length(0));
      placeMarker();
      cy.get('@createEntrance.all').should('have.length', 0);
      cy.get('@createCave.all').should('have.length', 0);
    });
  });

  it('hides points and placement for anonymous users and isolates accounts', () => {
    visitMap();
    placeMarker();
    visitMap({ userId: 2 });
    icon().should('not.exist');
    visitMap({ userId: null });
    icon().should('not.exist');
    map().rightclick('center');
    cy.get('[data-testid="personal-marker-place"]').should('not.exist');
    cy.window().should(win => expect(readMarkers(win)).to.have.length(1));
    visitMap();
    icon().should('have.length', 1);
  });

  it('opens marker actions with the keyboard without opening the map menu', () => {
    visitMap();
    placeMarker();
    icon().parent().focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.get('[data-testid="personal-marker-convert"]').should('be.visible');
    cy.get('[data-testid="personal-marker-place"]').should('not.exist');
    cy.get('[data-testid="personal-marker-delete"]').should('be.visible');
    cy.press(Cypress.Keyboard.Keys.ESC);
    cy.get('[data-testid="personal-marker-delete"]').should('not.exist');
    icon().parent().rightclick();
    cy.get('[data-testid="personal-marker-delete"]').should('be.visible');
    cy.get('[data-testid="personal-marker-place"]').should('not.exist');
  });

  it('prefills coordinates and keeps the marker when conversion is cancelled', () => {
    visitMap();
    placeMarker();
    convertMarker();
    cy.window().then(win => {
      const [marker] = readMarkers(win);
      cy.get('input[name="entrance.latitude"]').should(
        'have.value',
        String(marker.lat)
      );
      cy.get('input[name="entrance.longitude"]').should(
        'have.value',
        String(marker.lng)
      );
    });
    cy.get('[data-testid="form-action-row"]')
      .contains('button', 'Cancel')
      .click();
    icon().should('have.length', 1);
  });

  [false, true].forEach(fails => {
    it(`keeps the marker until the entrance ${fails ? 'fails' : 'succeeds'}`, () => {
      if (fails) {
        cy.intercept(
          { method: 'POST', pathname: '/api/v1/entrances' },
          { statusCode: 500, body: { message: 'Failed' } }
        ).as('createEntrance');
      }
      visitMap();
      placeMarker();
      convertMarker();
      cy.window().should(win => expect(readMarkers(win)).to.have.length(1));
      cy.get('input[name="cave.name"]').type('Prospection entrance');
      cy.get('[data-testid="form-action-row"] button[type="submit"]').then(
        ([button]) =>
          button.scrollIntoView({ behavior: 'instant', block: 'center' })
      );
      cy.get('[data-testid="form-action-row"] button[type="submit"]').click({
        scrollBehavior: false
      });
      cy.wait('@createCave');
      cy.wait('@createEntrance').then(({ request }) => {
        expect(request.body).not.to.have.property('personalMarkerId');
      });
      cy.window().should(win =>
        expect(readMarkers(win)).to.have.length(fails ? 1 : 0)
      );
    });
  });
});
