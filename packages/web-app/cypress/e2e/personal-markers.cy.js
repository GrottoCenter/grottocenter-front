const STORAGE_KEY = 'grottocenter_personalMarkers_v3_1';
const icon = () => cy.get('[data-testid="personal-marker-icon"]');
const map = () =>
  cy
    .get('[data-testid="map-container"]', { timeout: 20000 })
    .children()
    .first();
const readMarkers = win =>
  JSON.parse(win.localStorage.getItem(STORAGE_KEY) ?? '[]');

const setOnline = isOnline =>
  cy.window().then(win => {
    Object.defineProperty(win.navigator, 'onLine', {
      configurable: true,
      value: isOnline
    });
    win.dispatchEvent(new win.Event(isOnline ? 'online' : 'offline'));
  });

const visitMap = ({ zoom = 13, userId = 1, showEntrances = false } = {}) => {
  if (userId !== null) cy.loginAs({ id: userId });
  else cy.then(() => localStorage.removeItem('grottocenter_token'));
  cy.visit(`/map/45.5,6.5,${zoom}`, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      win.localStorage.setItem(
        'grottocenter_selectedLayers',
        JSON.stringify({
          entrances: showEntrances,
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
    const accounts = new Map();
    const accountMarkers = ({ headers }) => {
      const { id } = JSON.parse(atob(headers.authorization.split('.')[1]));
      if (!accounts.has(id)) accounts.set(id, new Map());
      return accounts.get(id);
    };
    const markersPath = '/api/v1/account/personal-markers';
    cy.intercept({ method: 'GET', pathname: markersPath }, req => {
      req.reply({ body: [...accountMarkers(req).values()] });
    });
    cy.intercept({ method: 'PUT', pathname: `${markersPath}/*` }, req => {
      const id = new URL(req.url).pathname.split('/').at(-1);
      const markers = accountMarkers(req);
      const created = !markers.has(id);
      const marker = { id, ...req.body };
      markers.set(id, marker);
      req.reply({ statusCode: created ? 201 : 200, body: marker });
    }).as('savePersonalMarker');
    cy.intercept({ method: 'DELETE', pathname: `${markersPath}/*` }, req => {
      const id = new URL(req.url).pathname.split('/').at(-1);
      accountMarkers(req).delete(id);
      req.reply({ statusCode: 204 });
    }).as('deletePersonalMarker');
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

  it('retries placement with the same UUID and starts a new UUID from the next menu', () => {
    const markers = [];
    let attempts = 0;
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/account/personal-markers' },
      req => req.reply({ body: markers })
    );
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/account/personal-markers/*' },
      req => {
        attempts += 1;
        if (attempts === 1) {
          req.reply({ statusCode: 500, body: { message: 'Failed' } });
          return;
        }
        markers.push({
          id: new URL(req.url).pathname.split('/').at(-1),
          ...req.body
        });
        req.reply({ statusCode: 201, body: markers.at(-1) });
      }
    ).as('retryMarker');
    visitMap();
    map().rightclick('center');
    cy.get('[data-testid="personal-marker-place"]').click();
    cy.wait('@retryMarker').then(({ request }) => {
      cy.wrap(request.url).as('firstMarkerUrl', { type: 'static' });
    });
    cy.contains(
      'Unable to update your markers. Check your connection and try again.'
    ).should('be.visible');
    icon().should('not.exist');
    cy.get('[data-testid="personal-marker-place"]').click();
    cy.wait('@retryMarker').then(({ request }) => {
      cy.get('@firstMarkerUrl').should('eq', request.url);
    });
    icon().should('have.length', 1);
    cy.get('[data-testid="personal-marker-place"]').should('not.exist');
    map().rightclick(200, 200);
    cy.get('[data-testid="personal-marker-place"]').click();
    cy.wait('@retryMarker').then(({ request }) => {
      cy.get('@firstMarkerUrl').should('not.eq', request.url);
    });
    icon().should('have.length', 2);
  });

  [
    {
      statusCode: 429,
      code: 'UNTRANSLATED_CODE',
      message: 'Too many requests'
    },
    {
      statusCode: 400,
      code: 'CAPTCHA_INVALID',
      message: 'Anti-bot verification failed. Please try again.'
    },
    {
      statusCode: 400,
      code: 'UNTRANSLATED_CODE',
      message:
        'Unable to update your markers. Check your connection and try again.'
    }
  ].forEach(({ statusCode, code, message }) => {
    it(`maps marker errors for HTTP ${statusCode} and ${code}`, () => {
      cy.intercept(
        { method: 'PUT', pathname: '/api/v1/account/personal-markers/*' },
        { statusCode, body: { code, message: 'Raw API message' } }
      ).as('failedMarker');
      visitMap();
      map().rightclick('center');
      cy.get('[data-testid="personal-marker-place"]').click();
      cy.wait('@failedMarker');
      cy.contains('[role="alert"]', message).should('be.visible');
      cy.contains('Raw API message').should('not.exist');
      icon().should('not.exist');
    });
  });

  it('silently cancels marker placement when the session is rejected', () => {
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/account/personal-markers/*' },
      { statusCode: 401, body: { message: 'Unauthorized' } }
    ).as('rejectedMarker');
    visitMap();
    map().rightclick('center');
    cy.get('[data-testid="personal-marker-place"]').click();
    cy.wait('@rejectedMarker');
    cy.window().should(win =>
      expect(win.localStorage.getItem('grottocenter_token')).to.eq(null)
    );
    cy.contains(
      'Unable to update your markers. Check your connection and try again.'
    ).should('not.exist');
  });

  [1280, 390].forEach(width => {
    it(`keeps markers visible offline and requires a connection for edits (${width}px)`, () => {
      cy.viewport(width, 844);
      visitMap({ zoom: 8 });
      placeMarker();
      cy.get('@createEntrance.all').should('have.length', 0);
      cy.get('@createCave.all').should('have.length', 0);
      cy.window().should(win => expect(readMarkers(win)).to.have.length(1));
      cy.reload();
      icon().should('have.length', 1);
      setOnline(false);
      icon().parent().click();
      cy.get('[data-testid="personal-marker-convert"]').should(
        'have.attr',
        'aria-disabled',
        'true'
      );
      cy.get('[data-testid="personal-marker-delete"]').should(([item]) => {
        expect(item.getAttribute('aria-disabled')).to.eq('true');
        const rect = item.getBoundingClientRect();
        const menuRect = item.closest('[role="menu"]').getBoundingClientRect();
        expect(rect.left).to.be.at.least(0);
        expect(rect.right).to.be.at.most(width);
        expect(rect.height).to.be.at.least(44);
        expect(rect.bottom).to.be.closeTo(menuRect.bottom, 0.5);
      });
      cy.screenshot(`personal-markers-${width}`, { capture: 'viewport' });
      cy.press(Cypress.Keyboard.Keys.ESC);
      map().rightclick('center');
      cy.get('[data-testid="personal-marker-place"]').should(
        'have.attr',
        'aria-disabled',
        'true'
      );
      cy.get('@savePersonalMarker.all').should('have.length', 1);
      cy.get('@deletePersonalMarker.all').should('have.length', 0);
      icon().should('be.visible');
      cy.press(Cypress.Keyboard.Keys.ESC);

      setOnline(true);
      icon().parent().click();
      cy.get('[data-testid="personal-marker-delete"]').click();
      cy.wait('@deletePersonalMarker')
        .its('response.statusCode')
        .should('eq', 204);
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
    [Cypress.Keyboard.Keys.ENTER, Cypress.Keyboard.Keys.SPACE].forEach(key => {
      icon().parent().focus();
      cy.press(key);
      cy.get('[data-testid="personal-marker-convert"]').should('be.visible');
      cy.get('[data-testid="personal-marker-place"]').should('not.exist');
      cy.get('[data-testid="personal-marker-delete"]').should('be.visible');
      cy.press(Cypress.Keyboard.Keys.ESC);
      cy.get('[data-testid="personal-marker-delete"]').should('not.exist');
    });
    // Focus can return to the marker before a menu item's Enter is released.
    icon().parent().should('be.focused').trigger('keyup', {
      eventConstructor: 'KeyboardEvent',
      key: 'Enter'
    });
    cy.get('[data-testid="personal-marker-delete"]').should('not.exist');
    icon().parent().rightclick();
    cy.get('[data-testid="personal-marker-delete"]').should('be.visible');
    cy.get('[data-testid="personal-marker-place"]').should('not.exist');
  });

  it('prefills coordinates and restores the map viewport and filters on return', () => {
    visitMap({ showEntrances: true });
    const filter = '[data-testid="entrance-size-small"]';
    const filterToggle = '[data-tour="filters-control-toggle"]';
    const expectRestoredViewport = () => {
      icon().should('have.length', 1).and('be.visible');
      cy.get('@mapViewport').then(({ lat, lng, zoom }) => {
        cy.location('pathname').should(path => {
          expect(path).to.match(/^\/ui\/map\//);
          const [restoredLat, restoredLng, restoredZoom] = decodeURIComponent(
            path
          )
            .slice('/ui/map/'.length)
            .split(',')
            .map(Number);
          expect(restoredLat).to.be.closeTo(lat, 1e-8);
          expect(restoredLng).to.be.closeTo(lng, 1e-8);
          expect(restoredZoom).to.eq(zoom);
        });
      });
    };
    cy.get(filterToggle).click();
    cy.get(filter).should('be.checked').focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.get(filter).should('not.be.checked');
    placeMarker();
    map().then(([element]) => {
      cy.wrap(element).dblclick(
        Math.round(element.clientWidth / 2) + 80,
        Math.round(element.clientHeight / 2) + 50
      );
    });
    cy.window()
      .should(win => {
        const { lng, zoom } = JSON.parse(
          win.localStorage.getItem('grottocenter_map_position')
        );
        expect(zoom).to.eq(14);
        expect(lng).to.be.greaterThan(6.501);
      })
      .then(win => {
        const viewport = JSON.parse(
          win.localStorage.getItem('grottocenter_map_position')
        );
        cy.wrap(viewport).as('mapViewport', { type: 'static' });
      });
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
    expectRestoredViewport();
    convertMarker();
    cy.go('back');
    expectRestoredViewport();
    cy.get(filterToggle).click();
    cy.get(filter).should('not.be.checked');
  });

  it('opens the conversion form when saving the map viewport fails', () => {
    visitMap();
    placeMarker();
    cy.window().then(win => {
      const replaceState = win.history.replaceState.bind(win.history);
      cy.stub(win.history, 'replaceState')
        .callsFake((state, title, url) => {
          if (typeof url === 'string' && url.startsWith('/ui/map/')) {
            throw new Error('Unable to replace the map history entry');
          }
          return replaceState(state, title, url);
        })
        .as('saveViewport');
    });
    convertMarker();
    cy.get('@saveViewport').should(stub => expect(stub.threw()).to.eq(true));
    cy.get('input[name="entrance.latitude"]').should('be.visible');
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
