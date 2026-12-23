const network = {
  id: 11,
  name: 'Test network',
  entrances: [
    { id: 101, name: 'First entrance', latitude: 45, longitude: 5 },
    { id: 102, name: 'Second entrance', latitude: 45.001, longitude: 5.001 }
  ],
  descriptions: [],
  massifs: [],
  documents: [],
  exploringOrganizations: []
};

const makeEntrance = isNetwork => ({
  ...network.entrances[0],
  cave: {
    ...network,
    entrances: isNetwork ? network.entrances : [network.entrances[0]]
  },
  descriptions: [],
  documents: [],
  comments: [],
  locations: [],
  histories: [],
  riggings: [],
  massifs: []
});

const visit = (path, { isMobile = false } = {}) => {
  cy.visit(path, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      win.localStorage.removeItem('entityTable_rowsPerPage');
      if (isMobile) {
        Object.defineProperty(win.navigator, 'userAgent', {
          value:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
          configurable: true
        });
      }
    }
  });
  // Wait for the lazy-loaded page before timing requests from the Science tab.
  cy.get('h1', { timeout: 30000 }).should('be.visible');
};

const replyPage = (req, points) => {
  const page = Number(req.query.page);
  const size = Number(req.query.size);
  req.reply({
    points: points.slice((page - 1) * size, page * size),
    total: points.length,
    page,
    size
  });
};

const solo = { type: 'entrance', id: 101, name: 'First entrance' };
const shared = { type: 'network', id: 11, name: 'Test network' };
describe('Associated points in Science', () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.loginAs({ groups: ['User', 'Administrator'] });
    cy.intercept('GET', '**/api/v1/caves/11', { body: network });
    cy.intercept('GET', '**/api/v1/entrances/101', {
      body: makeEntrance(false)
    });
  });

  ['/entrances/101', '/caves/11'].forEach(path => {
    it(`loads points on ${path} only when Science is opened and paginates them`, () => {
      const points = Array.from({ length: 21 }, (_, index) => ({
        id: index + 1,
        label: `Station ${index + 1}`,
        underground: [true, false, null][index % 3],
        association: path === '/caves/11' ? shared : solo
      }));
      cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
        expect(req.query).not.to.have.property('caveId');
        if (path === '/caves/11') expect(req.query.networkId).to.eq('11');
        else expect(req.query.entranceId).to.eq('101');
        replyPage(req, points);
      }).as('associatedPoints');
      visit(path);
      cy.get('@associatedPoints.all').should('have.length', 0);
      cy.contains('[role="tab"]', 'Science').click();
      cy.wait('@associatedPoints');
      cy.get('#science [role="alert"]').should(
        'contain.text',
        'Science data integration in progress.'
      );
      cy.get('[data-testid="science-points"]').within(() => {
        cy.contains('td', /^Station 1$/).should('be.visible');
        cy.contains('21 results').should('be.visible');
        cy.get('thead:not([aria-hidden="true"]) th').should('have.length', 3);
        cy.contains('thead:not([aria-hidden="true"]) th', /^Underground$/).as(
          'undergroundColumn'
        );
        cy.contains('tr', 'Station 1')
          .contains('svg[role="img"] title', /^Yes$/)
          .should('exist');
        cy.contains('tr', 'Station 2')
          .contains('svg[role="img"] title', /^No$/)
          .should('exist');
        cy.get('@undergroundColumn')
          .invoke('index')
          .then(columnIndex => {
            cy.contains('tr', 'Station 3')
              .find('td')
              .eq(columnIndex)
              .should('have.text', '-');
          });
        cy.get('button[aria-label="Next page"]').click();
      });
      cy.wait('@associatedPoints').its('request.query.page').should('eq', '2');
      cy.get('@associatedPoints.all').should('have.length', 2);
      cy.get('[data-testid="science-points"]').within(() => {
        cy.contains('td', 'Station 21').should('be.visible');
        cy.contains('td', /^Station 1$/).should('not.exist');
      });
    });
  });

  it('creates a point on the cave of a standalone entrance with a locked location', () => {
    cy.intercept('GET', '**/api/v1/caves/11', {
      body: makeEntrance(false).cave
    });
    const point = {
      id: 8,
      label: 'New station',
      underground: true,
      association: solo
    };
    cy.intercept('GET', '**/api/v1/points/8', { body: point });
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      expect(req.query.entranceId).to.eq('101');
      replyPage(req, []);
    }).as('points');
    cy.intercept('POST', '**/api/v1/points', { body: point }).as('createPoint');
    visit('/entrances/101?tab=science');
    cy.wait('@points');
    cy.get('[data-testid="science-points"]').contains('button', 'New').click();
    cy.location('pathname').should('eq', '/ui/entity/add/point');
    cy.location('search').should('eq', '?entranceId=101');
    cy.get('[data-testid="point-form"] input[role="combobox"]')
      .should('be.disabled')
      .and('have.value', 'First entrance');
    cy.get('[data-testid="point-label"] input').type('New station');
    cy.get('[data-testid="point-underground"]').check();
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@createPoint').its('request.body').should('deep.equal', {
      label: 'New station',
      underground: true,
      entranceId: 101
    });
    cy.location('pathname').should('eq', '/ui/points/8');
  });

  ['/caves/11', '/entrances/101'].forEach(path => {
    it(`returns to the Science tab on ${path} after cancelling network point creation`, () => {
      cy.intercept('GET', '**/api/v1/entrances/101', {
        body: makeEntrance(true)
      });
      cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req =>
        replyPage(req, [])
      );
      visit(`${path}?tab=science`);
      cy.get('[data-testid="science-points"]')
        .contains('button', 'New')
        .click();
      cy.get('[data-testid="point-form"] input[role="combobox"]')
        .should('be.disabled')
        .and('have.value', 'Test network');
      cy.contains('button', 'Cancel').click();
      cy.location('pathname').should('eq', `/ui${path}`);
      cy.location('search').should('eq', '?tab=science');
      cy.get('[data-testid="science-points"]').should('be.visible');
    });
  });

  it('returns to the single entrance when cancelling a bookmarked creation URL', () => {
    cy.intercept('GET', '**/api/v1/caves/11', {
      body: makeEntrance(false).cave
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req =>
      replyPage(req, [])
    );
    visit('/entity/add/point?entranceId=101');
    cy.get('[data-testid="point-form"]').contains('button', 'Cancel').click();
    cy.location('pathname').should('eq', '/ui/entrances/101');
    cy.location('search').should('eq', '?tab=science');
    cy.get('[data-testid="science-points"]').should('be.visible');
  });

  it('associates a free point with the whole network from a member entrance', () => {
    const station = {
      id: 8,
      label: 'Station',
      association: null,
      canAssociate: true,
      underground: false
    };
    cy.intercept('GET', '**/api/v1/entrances/101', {
      body: makeEntrance(true)
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      const points = [
        station,
        { ...station, id: 9, association: null, canAssociate: false }
      ];
      replyPage(
        req,
        req.query.networkId
          ? points.filter(
              point => String(point.association?.id) === req.query.networkId
            )
          : points
      );
    }).as('points');
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/8' }, req =>
      req.reply(station)
    );
    cy.intercept({ method: 'PATCH', pathname: '/api/v1/points/8' }, req => {
      station.association = shared;
      station.canAssociate = false;
      req.reply(station);
    }).as('associatePoint');
    visit('/entrances/101?tab=science');
    cy.wait('@points');
    cy.get('[data-testid="associate-point-button"]').click();
    cy.get('[data-result-id="9"]')
      .should('contain.text', 'Already linked')
      .find('button')
      .should('not.exist');
    cy.get('[data-result-id="8"]').contains('button', 'Select').click();
    cy.get('[data-testid="confirm-point-association"]')
      .closest('[role="dialog"]')
      .should('contain.text', 'Test network #11')
      .and('contain.text', 'Station #8');
    cy.get('[data-testid="confirm-point-association"]').click();
    cy.wait('@associatePoint')
      .its('request.body')
      .should('deep.equal', { networkId: 11, onlyIfDetached: true });
    cy.get('[data-testid="points-search"]').should('not.exist');
    cy.get('[data-testid="science-points"]')
      .contains('Station')
      .should('be.visible');
  });

  it('prevents moving a point linked elsewhere after the network search opened', () => {
    cy.viewport('iphone-x');
    const point = {
      id: 8,
      label: 'Station',
      association: null,
      canAssociate: true,
      underground: false
    };
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req =>
      replyPage(req, req.query.networkId ? [] : [point])
    ).as('points');
    cy.intercept('GET', '**/api/v1/points/8', {
      body: { ...point, association: null, canAssociate: false }
    });
    cy.intercept('PATCH', '**/api/v1/points/*', { statusCode: 409 }).as('move');
    visit('/caves/11?tab=science', { isMobile: true });
    cy.wait('@points');
    cy.get('[data-testid="associate-point-button"]').click();
    cy.get('[data-result-id="8"]').contains('button', 'Select').click();
    cy.get('[data-testid="confirm-point-association"]').click();
    cy.contains('This point is no longer available.').should('be.visible');
    cy.get('[data-testid="confirm-point-association"]').should('be.disabled');
    cy.wait('@move')
      .its('request.body')
      .should('deep.equal', { networkId: 11, onlyIfDetached: true });
  });

  it('labels the network collection explicitly on an entrance belonging to that network', () => {
    cy.intercept('GET', '**/api/v1/entrances/101', {
      body: makeEntrance(true)
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      expect(req.query.networkId).to.eq('11');
      expect(req.query).not.to.have.property('entranceId');
      replyPage(req, [
        {
          id: 7,
          label: 'Network station',
          association: shared,
          underground: true
        }
      ]);
    }).as('networkPoints');
    visit('/entrances/101?tab=science');
    cy.wait('@networkPoints');
    cy.get('[data-testid="science-points"]').within(() => {
      cy.contains('h2', 'Network points').should('be.visible');
      cy.get('a[href="/ui/caves/11"]').should('contain', 'Test network');
      cy.contains('td', 'Network station').should('be.visible');
    });
  });

  it('rejects unrelated points if the server ignores the cave filter', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      expect(req.query.entranceId).to.eq('101');
      replyPage(req, [
        {
          id: 999,
          label: 'Unrelated station',
          association: null,
          canAssociate: false,
          underground: false
        }
      ]);
    });
    visit('/entrances/101?tab=science');
    cy.get('[data-testid="science-points"]').within(() => {
      cy.contains('Unable to load the points.').should('be.visible');
      cy.contains('Unrelated station').should('not.exist');
    });
  });

  it('shows an inline error once, retries, and then displays an empty collection', () => {
    let shouldFail = true;
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      if (shouldFail) {
        req.reply({ statusCode: 404, body: { message: 'Not found' } });
      } else {
        replyPage(req, []);
      }
    }).as('points');
    visit('/caves/11?tab=science');
    cy.wait('@points');
    cy.get('[data-testid="science-points"]').within(() => {
      cy.contains('Unable to load the points.').should('be.visible');
      cy.contains('No results').should('not.exist');
      cy.then(() => {
        shouldFail = false;
      });
      cy.contains('button', 'Retry').click();
    });
    cy.get('@points.all').should('have.length', 2);
    cy.get('[data-testid="science-points"]').within(() => {
      cy.contains('No results').should('be.visible');
      cy.get('[data-testid="fetch-error-state"]').should('not.exist');
    });
  });

  it('continues to page three after retrying page two', () => {
    const points = Array.from({ length: 41 }, (_, index) => ({
      id: index + 1,
      label: `Station ${index + 1}`,
      association: shared,
      underground: true
    }));
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req =>
      replyPage(req, points)
    ).as('points');
    visit('/caves/11?tab=science');
    cy.wait('@points');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points', times: 1 },
      {
        statusCode: 404,
        body: { message: 'Not found' }
      }
    );
    cy.get('[data-testid="science-points"]').within(() => {
      cy.get('button[aria-label="Next page"]').click();
      cy.contains('button', 'Retry').click();
      cy.contains('td', 'Station 21').should('be.visible');
      cy.get('button[aria-label="Next page"]').click();
      cy.contains('td', 'Station 41').should('be.visible');
    });
  });

  it('retains previous network cards when retrying Load more on mobile', () => {
    cy.viewport(390, 844);
    const points = Array.from({ length: 21 }, (_, index) => ({
      id: index + 1,
      label: `Mobile station ${index + 1}`,
      association: shared,
      underground: true
    }));
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req =>
      replyPage(req, points)
    ).as('points');
    visit('/caves/11?tab=science', { isMobile: true });
    cy.wait('@points');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points', times: 1 },
      {
        statusCode: 404,
        body: { message: 'Not found' }
      }
    );
    cy.get('[data-testid="science-points"]').within(() => {
      cy.get('a[href="/ui/points/1"]').should('be.visible');
      cy.contains('button', 'Load more').click();
      cy.contains('button', 'Retry').click();
      cy.get('a[href="/ui/points/21"]').should('be.visible');
      cy.get('a[href="/ui/points/1"]').should('exist');
      cy.contains('button', 'Load more').should('not.exist');
    });
    cy.get('@points.all').should('have.length', 2);
  });
});
