const networkTarget = { type: 'network', id: 11, name: 'Test cave' };
const undergroundPoint = {
  id: 5,
  label: 'Underground station',
  association: networkTarget,
  underground: true,
  latitude: 45,
  longitude: 6,
  documents: [],
  positions: [],
  positionCount: 0,
  isDeleted: false
};

const surfacePoint = {
  ...undergroundPoint,
  id: 6,
  label: 'Surface station',
  association: null,
  underground: false,
  latitude: 0,
  longitude: 0
};

const cave = {
  id: 11,
  name: 'Test cave',
  entrances: [
    { id: 101, latitude: 48, longitude: 10, isSensitive: false },
    { id: 102, latitude: 50, longitude: 12, isSensitive: false },
    { id: 103, latitude: 5, longitude: 1, isSensitive: true }
  ]
};

const document = {
  id: 20,
  title: 'Point survey',
  type: 'Topographic Drawing',
  isValidated: true,
  files: []
};

const visit = (path, { isMobile = false } = {}) =>
  cy.visit(path, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      if (isMobile) {
        Object.defineProperty(win.navigator, 'userAgent', {
          value:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
          configurable: true
        });
      }
    }
  });

const setUnderground = isUnderground => {
  if (isUnderground) {
    cy.get('[data-testid="point-underground"]').check();
  } else {
    cy.get('[data-testid="point-underground"]').uncheck();
  }
};

describe('Point management', () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/caves/11' },
      {
        body: cave
      }
    );
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      const query = String(req.query.query ?? '').toLowerCase();
      const { underground } = req.query;
      const points = [undergroundPoint, surfacePoint].filter(
        point =>
          point.label.toLowerCase().includes(query) &&
          (underground === undefined ||
            String(point.underground) === underground)
      );
      req.reply({
        points,
        total: points.length,
        page: Number(req.query.page),
        size: Number(req.query.size)
      });
    }).as('points');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      {
        body: undergroundPoint
      }
    ).as('undergroundPoint');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/6' },
      {
        body: surfacePoint
      }
    ).as('surfacePoint');
    cy.intercept('GET', '**/api/v1/points/*/documents*', {
      body: { documents: [], total: 0, page: 1, size: 20 }
    }).as('pointDocuments');
  });

  it('uses the entrance column proportions with location left of the description', () => {
    cy.intercept('GET', '**/api/v1/points/6', {
      body: {
        ...surfacePoint,
        city: 'Corrençon-en-Vercors',
        county: 'Isère',
        region: 'Auvergne-Rhône-Alpes',
        country: 'FR',
        countryName: 'France'
      }
    }).as('surfacePointWithTerritory');
    visit('/points/6');
    cy.wait('@surfacePointWithTerritory');
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
    cy.get(
      '[data-testid="point-map"] [data-testid="entrance-disc-marker"]'
    ).should('not.exist');
    cy.get('[data-testid="point-location"]').within(() => {
      cy.contains('Coordinates (WGS84)').should('be.visible');
      cy.contains('Territory').should('be.visible');
      cy.contains(
        'Corrençon-en-Vercors, Isère, Auvergne-Rhône-Alpes, France'
      ).should('be.visible');
      cy.contains('a', 'Open map').should(
        'have.attr',
        'href',
        '/ui/map/0,0,16?entity=point:6'
      );
    });
    cy.get('[aria-label="Copy coordinates"]').should('be.visible');
    cy.get('[aria-label="Change coordinate system"]').should('be.visible');
    cy.get('[aria-label="Open on map"]').should('be.visible');
    cy.get('[data-testid="point-characteristics"]').should('not.exist');
    cy.get('[data-testid="point-properties"] img[alt="Underground"]').should(
      'not.exist'
    );
    cy.get('[data-testid="point-properties"]').should('not.contain', 'Depth');
    cy.viewport(1200, 900);
    cy.get('[data-testid="point-overview"]').should(([overview]) => {
      const [location, details] = overview.children;
      const description = details.querySelector('#description');
      const left = location.getBoundingClientRect();
      const right = details.getBoundingClientRect();
      const { defaultView } = overview.ownerDocument;
      const locationHeading = location.querySelector('h2');
      const descriptionHeading = description.querySelector('h2');
      const locationTitle = defaultView.getComputedStyle(locationHeading);
      const descriptionTitle = defaultView.getComputedStyle(descriptionHeading);
      expect(left.right).to.be.lessThan(right.left);
      expect(left.width / right.width).to.be.closeTo(1.12, 0.01);
      expect(locationHeading.getBoundingClientRect().top).to.be.closeTo(
        descriptionHeading.getBoundingClientRect().top,
        0.5
      );
      expect(descriptionTitle.color).to.equal(locationTitle.color);
      expect(descriptionTitle.fontSize).to.equal(locationTitle.fontSize);
    });
    cy.viewport(1440, 900);
    cy.get('[data-testid="point-overview"]').should(([overview]) => {
      const [location, details] = overview.children;
      const left = location.getBoundingClientRect();
      const right = details.getBoundingClientRect();
      expect(left.width / right.width).to.be.closeTo(1.38, 0.01);
    });
    cy.viewport(680, 900);
    cy.get('[data-testid="point-overview"]').should(([overview]) => {
      const [location, details] = overview.children;
      expect(details.getBoundingClientRect().top).to.be.greaterThan(
        location.getBoundingClientRect().bottom
      );
    });
    cy.viewport('iphone-x');
    cy.get('[data-testid="point-map"]').should(map => {
      const bounds = map[0].getBoundingClientRect();
      const [coordinates] = map
        .closest('[data-testid="point-properties"]')
        .find('[aria-label="Copy coordinates"]');
      expect(coordinates.getBoundingClientRect().bottom).to.be.lessThan(
        bounds.top
      );
      expect(bounds.height).to.be.lessThan(300);
      expect(bounds.right).to.be.at.most(375);
    });
  });

  it('distinguishes a surface point from an entrance with the same id and coordinates', () => {
    const entrance = {
      id: surfacePoint.id,
      name: 'Cave entrance',
      latitude: surfacePoint.latitude,
      longitude: surfacePoint.longitude
    };
    cy.intercept('GET', '**/api/v1/points/6', {
      body: { ...surfacePoint, association: { ...entrance, type: 'entrance' } }
    });
    cy.intercept('GET', '**/api/v1/entrances/6', { body: entrance });
    visit('/points/6');

    cy.get('[data-testid="point-characteristics"]').within(() => {
      cy.get('a[href="/ui/entrances/6"]').should('contain', entrance.name);
      cy.get('img[alt="Entrance"]').should('be.visible');
    });
    cy.get('[data-testid="point-map"]').should($map => {
      const point = $map[0].querySelector('.point-marker');
      const entry = $map[0].querySelector(
        '[data-testid="entrance-disc-marker"]'
      );
      expect(point).not.to.equal(null);
      expect(entry).not.to.equal(null);
      expect(entry.getBoundingClientRect().left).to.be.greaterThan(
        point.getBoundingClientRect().right
      );
    });
  });

  it('waits for the cave before showing the surface point and public entrances', () => {
    let releaseCave;
    const caveReady = new Cypress.Promise(resolve => {
      releaseCave = resolve;
    });
    cy.intercept('GET', '**/api/v1/points/6', {
      body: { ...surfacePoint, association: networkTarget }
    });
    cy.intercept('GET', '**/api/v1/caves/11', req =>
      caveReady.then(() =>
        req.reply({
          ...cave,
          entrances: [
            { id: 101, name: 'East entrance', latitude: 0, longitude: 0.05 },
            { id: 102, name: 'West entrance', latitude: 0, longitude: -0.05 },
            { id: 103, latitude: 1, longitude: 1, isSensitive: true },
            { id: 104, latitude: 2, longitude: 2, isDeleted: true }
          ]
        })
      )
    ).as('network');
    visit('/points/6');
    cy.get('[data-testid="point-location"] [role="progressbar"]').should(
      'exist'
    );
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.get('[aria-label="Copy coordinates"]').should('not.exist');
    cy.then(releaseCave);
    cy.wait('@network');

    cy.get('[data-testid="point-map"]').should($map => {
      const bounds = $map[0].getBoundingClientRect();
      const entrances = $map[0].querySelectorAll(
        '[data-testid="entrance-disc-marker"]'
      );
      const point = $map[0].querySelector('.point-marker');
      expect(entrances).to.have.length(2);
      expect(point).not.to.equal(null);
      [point, ...entrances].forEach(marker => {
        const markerBounds = marker.getBoundingClientRect();
        expect(markerBounds.left).to.be.greaterThan(bounds.left);
        expect(markerBounds.right).to.be.lessThan(bounds.right);
      });
    });
  });

  it('lists the positioning documents in characteristics, including a surface point with no cave', () => {
    const positions = [
      { pointId: 6, documentId: 20, document: { id: 20, title: 'Point plan' } },
      {
        pointId: 6,
        documentId: 21,
        document: { id: 21, title: 'Point section' }
      },
      { pointId: 6, documentId: 22, document: { id: 22, title: '   ' } }
    ];
    cy.intercept('GET', '**/api/v1/points/6', {
      body: {
        ...surfacePoint,
        positions,
        positionCount: 3,
        documents: [{ ...document, id: 99, title: 'Attached report' }]
      }
    });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/6/positions' },
      { body: { positions, total: 3, page: 1, size: 100 } }
    ).as('positionDocuments');
    visit('/points/6');
    cy.get('[data-testid="point-properties"]').within(() => {
      cy.contains('Characteristics').should('be.visible');
      cy.contains('Appears on').should('be.visible');
      cy.get('a[href="/ui/documents/20"]').should('have.text', 'Point plan');
      cy.get('a[href="/ui/documents/21"]').should('have.text', 'Point section');
      cy.get('a[href="/ui/documents/22"]').should('have.text', '22');
      cy.contains('Attached report').should('not.exist');
    });
    cy.get('@positionDocuments.all').should('have.length', 0);
    cy.viewport(390, 844);
    cy.get('[data-testid="point-position-documents"] a').should('be.visible');
  });

  it('opens independent plan and section positions across pages in one document', () => {
    const positions = Array.from({ length: 101 }, (_, index) => ({
      pointId: 5,
      pageNumber: 1,
      fileId: index + 1,
      documentId: Math.min(index + 20, 119),
      document: {
        id: Math.min(index + 20, 119),
        title: `Survey ${index + 1}`,
        files: [
          { id: 100, fileName: 'Plan.svg' },
          { id: 101, fileName: 'Section.jpg' }
        ]
      }
    }));
    cy.intercept('GET', '**/api/v1/points/5', {
      body: {
        ...undergroundPoint,
        positions: positions.slice(0, 20),
        positionCount: 101
      }
    });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5/positions' },
      req => {
        const page = Number(req.query.page);
        req.reply({
          positions: positions.slice((page - 1) * 100, page * 100),
          total: 101,
          page,
          size: 100
        });
      }
    ).as('positionDocuments');
    visit('/points/5');
    cy.wait('@positionDocuments').its('request.query').should('deep.equal', {
      page: '1',
      size: '100'
    });
    cy.wait('@positionDocuments')
      .its('request.query.page')
      .should('equal', '2');
    cy.get('[data-testid="point-position-documents"] a').should(
      'have.length',
      101
    );
    cy.get('a[href="/ui/documents/119?file=100&point=5"]').should(
      'have.text',
      'Plan.svg'
    );
    cy.get('a[href="/ui/documents/119?file=101&point=5"]').should(
      'have.text',
      'Section.jpg'
    );
  });

  it('keeps the positioning preview visible while a failed full list can be retried', () => {
    const positions = [
      { pointId: 5, documentId: 20, document: { id: 20, title: 'Point plan' } },
      {
        pointId: 5,
        documentId: 21,
        document: { id: 21, title: 'Point section' }
      }
    ];
    cy.intercept('GET', '**/api/v1/points/5', {
      body: {
        ...undergroundPoint,
        positions: positions.slice(0, 1),
        positionCount: 2
      }
    });
    let shouldFail = true;
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5/positions' },
      req => {
        if (shouldFail) {
          req.reply({ statusCode: 404, body: { message: 'Not found' } });
        } else {
          req.reply({ positions, total: 2, page: 1, size: 100 });
        }
      }
    ).as('positionDocuments');
    visit('/points/5');
    cy.get('[data-testid="point-position-documents"]').within(() => {
      cy.contains('Point plan').should('be.visible');
      cy.contains(
        'Unable to load the documents on which this point appears.'
      ).should('be.visible');
      cy.then(() => {
        shouldFail = false;
      });
      cy.contains('button', 'Retry').click();
      cy.contains('Point section').should('be.visible');
      cy.get('[data-testid="fetch-error-state"]').should('not.exist');
    });
    cy.get('@positionDocuments.all').should('have.length', 2);
  });

  it('locates underground points from the cave and replaces the unclassified warning with a placeholder', () => {
    visit('/points/5');
    cy.get('[data-testid="point-characteristics"]').within(() => {
      cy.get('img[alt="Underground"]').should('be.visible');
      cy.contains('Underground').should('be.visible');
      cy.get('img[alt="Network"]').should('be.visible');
      cy.get('a[href="/ui/caves/11"]').should('contain', 'Test cave');
    });
    cy.get('[data-testid="point-location"] img[alt="Underground"]').should(
      'not.exist'
    );
    cy.get('[data-testid="point-properties"]').should('not.contain', 'Depth');
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
    cy.contains(
      'figcaption',
      'Approximate location based on the associated entrance or network.'
    )
      .next('[data-testid="point-map"]')
      .should('be.visible');
    cy.get('[data-testid="point-location"]')
      .contains('a', 'Open map')
      .should('have.attr', 'href', '/ui/map/49,11,16');
    cy.get('[aria-label="Copy coordinates"]').should('not.exist');

    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      { body: { ...undergroundPoint, underground: null } }
    );
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'No location is known for this point.'
    );
    cy.contains(/^Unclassified$/).should('not.exist');
    cy.get('[data-testid="point-properties"] img[alt="Underground"]').should(
      'not.exist'
    );
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.get('[data-testid="point-location"]')
      .contains('a', 'Open map')
      .should('not.exist');
    cy.get('[aria-label="Copy coordinates"]').should('not.exist');
  });

  it('shows a standalone entrance with its own link and icon', () => {
    const entrance = { ...cave.entrances[0], name: 'Single entrance' };
    cy.intercept('GET', '**/api/v1/entrances/101', { body: entrance });
    cy.intercept('GET', '**/api/v1/points/5', {
      body: {
        ...undergroundPoint,
        association: { type: 'entrance', id: 101, name: entrance.name }
      }
    });
    visit('/points/5');
    cy.get('[data-testid="point-characteristics"]').within(() => {
      cy.get('a[href="/ui/entrances/101"]').should(
        'contain',
        'Single entrance'
      );
      cy.get('img[alt="Entrance"]').should('be.visible');
    });
    cy.get('[data-testid="point-location"] a[href="/ui/entrances/101"]').should(
      'not.exist'
    );
    cy.get('[data-testid="point-map"]').within(() => {
      cy.get('[data-testid="entrance-disc-marker"]').should('be.visible');
      cy.get('.point-marker').should('not.exist');
    });
    cy.get('[data-testid="point-location"]')
      .contains('a', 'Open map')
      .should('have.attr', 'href', '/ui/map/48,10,16?entity=entrance:101');
    cy.get('[data-testid="point-overview"]').should(([overview]) => {
      const [location, details] = overview.children;
      const characteristics = details.querySelector(
        '[data-testid="point-characteristics"]'
      );
      const description = details.querySelector('#description');
      const bounds = characteristics.getBoundingClientRect();
      expect(bounds.left).to.be.greaterThan(
        location.getBoundingClientRect().right
      );
      expect(bounds.bottom).to.be.lessThan(
        description.getBoundingClientRect().top
      );
    });
    cy.get('a[href="/ui/caves/11"]').should('not.exist');
    cy.get('[data-testid="point-properties"]').should('not.contain', 'Cave');

    cy.intercept('GET', '**/api/v1/points/5', {
      body: {
        ...undergroundPoint,
        association: { type: 'entrance', id: 101, name: entrance.name },
        underground: null
      }
    });
    visit('/points/5');
    cy.get(
      '[data-testid="point-map"] [data-testid="entrance-disc-marker"]'
    ).should('be.visible');
  });

  it('reads entrance and network associations directly', () => {
    const entrance = {
      ...cave.entrances[0],
      name: 'Associated entrance'
    };
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/101' },
      { body: entrance }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      {
        body: {
          ...undergroundPoint,
          association: { type: 'entrance', id: 101, name: entrance.name }
        }
      }
    );
    visit('/points/5');
    cy.get('a[href="/ui/entrances/101"]').should(
      'contain',
      'Associated entrance'
    );
    cy.get(
      '[data-testid="point-map"] [data-testid="entrance-disc-marker"]'
    ).should('be.visible');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      {
        body: {
          ...undergroundPoint,
          association: { type: 'network', id: 11, name: 'Associated network' }
        }
      }
    );
    visit('/points/5');
    cy.get('a[href="/ui/caves/11"]').should('contain', 'Associated network');
    cy.get('[data-testid="point-properties"] img[alt="Network"]').should(
      'be.visible'
    );
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      { body: { ...undergroundPoint, association: null } }
    );
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'No location is known for this point.'
    );
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.get('a[href="/ui/caves/11"]').should('not.exist');
  });

  it('hides a surface point at a protected entrance unless the viewer is an administrator', () => {
    cy.intercept('GET', '**/api/v1/points/6', {
      body: { ...surfacePoint, association: networkTarget }
    });
    cy.intercept('GET', '**/api/v1/caves/11', {
      body: { ...cave, entrances: [{ id: 101, isSensitive: true }] }
    });
    visit('/points/6');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'Sensitive location'
    );
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.get('[aria-label="Copy coordinates"]').should('not.exist');
    cy.contains('a', 'Open map').should('not.exist');
    cy.loginAs({ groups: ['Administrator'] });
    visit('/points/6');
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
    cy.get('[aria-label="Copy coordinates"]').should('be.visible');
  });

  it('reuses the protected location lock and exposes a map only to administrators', () => {
    const protectedCave = {
      ...cave,
      entrances: [
        {
          id: 101,
          latitude: 48,
          longitude: 10,
          isSensitive: true,
          isSensitiveLocked: true
        }
      ]
    };
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/caves/11' },
      { body: protectedCave }
    );
    cy.intercept('GET', '**/api/v1/entrances/101', {
      body: protectedCave.entrances[0]
    });
    cy.intercept('GET', '**/api/v1/points/5', {
      body: {
        ...undergroundPoint,
        association: { type: 'entrance', id: 101, name: 'Protected' }
      }
    });
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'Sensitive location'
    );
    cy.get('[data-testid="point-properties"]')
      .contains('Approximate location')
      .should('not.exist');
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.get('[aria-label="Copy coordinates"]').should('not.exist');
    cy.get('[data-testid="point-location"]')
      .contains('a', 'Open map')
      .should('not.exist');
    cy.loginAs({ groups: ['Administrator'] });
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'Sensitive entrance'
    );
    cy.get(
      '[data-testid="point-map"] [data-testid="entrance-disc-marker"]'
    ).should('be.visible');
    cy.get('[data-testid="point-location"]')
      .contains('a', 'Open map')
      .should('have.attr', 'href', '/ui/map/48,10,16?entity=entrance:101');
    cy.get(
      '[aria-label="The sensitivity of this entrance is locked by an administrator."]'
    ).should('be.visible');
  });

  it('shows an unknown location without falling back to legacy underground coordinates', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      { body: { ...undergroundPoint, association: null } }
    );
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(location => {
      expect(location.text()).to.contain(
        'No location is known for this point.'
      );
      expect(location[0].getBoundingClientRect().height).to.be.lessThan(150);
    });
    cy.get('[data-testid="point-map"]').should('not.exist');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/5' },
      { body: undergroundPoint }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/caves/11' },
      { body: { ...cave, entrances: [] } }
    );
    visit('/points/5');
    cy.get('[data-testid="point-location"]').should(
      'contain',
      'No location is known for this point.'
    );
    cy.get('[data-testid="point-map"]').should('not.exist');
  });

  it('displays the underground boolean and filters it through the API', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points', middleware: true },
      req => {
        req.on('before:response', res => {
          if (req.query.underground === undefined) res.body.total = 42;
        });
      }
    );
    visit('/points');
    cy.wait('@points')
      .its('request.query')
      .should('not.have.property', 'underground');
    cy.contains('th', /^Underground$/).should('be.visible');
    cy.contains('tr', undergroundPoint.label)
      .contains('svg[role="img"] title', /^Yes$/)
      .should('exist');
    cy.contains('tr', surfacePoint.label)
      .contains('svg[role="img"] title', /^No$/)
      .should('exist');
    cy.get('button[aria-label="Next page"]').click();
    cy.wait('@points').its('request.query.page').should('eq', '2');
    cy.contains('button', 'Advanced filters')
      .should('have.attr', 'aria-expanded', 'false')
      .click();
    cy.get('[role="group"][aria-label="Underground"]').as('undergroundFilter');
    cy.get('@undergroundFilter')
      .contains('[role="button"]', /^All$/)
      .should('have.attr', 'aria-pressed', 'true');
    cy.get('@undergroundFilter').should('not.contain.text', 'Unclassified');
    cy.get('@undergroundFilter').contains('[role="button"]', /^Yes$/).click();
    cy.contains('td', surfacePoint.label).should('exist');
    cy.get('@points.all').should('have.length', 2);
    cy.contains('button[type="submit"]', /^Search$/).click();
    cy.wait('@points')
      .its('request.query')
      .should('include', { underground: 'true', page: '1' });
    cy.contains('td', undergroundPoint.label).should('exist');
    cy.contains('td', surfacePoint.label).should('not.exist');
    cy.get('@undergroundFilter').contains('[role="button"]', /^No$/).click();
    cy.contains('button[type="submit"]', /^Search$/).click();
    cy.wait('@points').its('request.query.underground').should('eq', 'false');
    cy.contains('td', surfacePoint.label).should('exist');
    cy.contains('td', undergroundPoint.label).should('not.exist');
    cy.get('@undergroundFilter').contains('[role="button"]', /^All$/).click();
    cy.contains('button[type="submit"]', /^Search$/).click();
    cy.contains('td', undergroundPoint.label).should('exist');
    cy.contains('td', surfacePoint.label).should('exist');
  });

  it('blocks submission while an entrance resolves and reveals a failed selection', () => {
    let releaseResponse;
    const canRespond = new Cypress.Promise(resolve => {
      releaseResponse = resolve;
    });
    cy.intercept('POST', '/api/v1/search', {
      body: {
        results: [{ id: '101', name: 'Upper entrance', _type: 'entrances' }]
      }
    }).as('targets');
    cy.intercept('GET', '/api/v1/entrances/101', req =>
      canRespond.then(() => req.reply({ statusCode: 404, body: {} }))
    ).as('entrance');
    visit('/points');
    cy.wait('@points');
    cy.contains('button', 'Advanced filters').click();
    cy.get('input[placeholder="Search for an entrance or network"]').type(
      'Upper'
    );
    cy.wait('@targets');
    cy.contains('[role="option"]', 'Upper entrance').click();
    cy.contains('button[type="submit"]', /^Search$/).should('be.disabled');
    cy.contains('button', 'Advanced filters').click();
    cy.contains('button', 'Advanced filters').should(
      'have.attr',
      'aria-expanded',
      'false'
    );
    cy.then(() => releaseResponse());
    cy.wait('@entrance');
    cy.contains('button', 'Advanced filters').should(
      'have.attr',
      'aria-expanded',
      'true'
    );
    cy.contains(
      'This entrance or network is no longer available. Select another one.'
    ).should('be.visible');
    cy.contains('button[type="submit"]', /^Search$/).should('be.disabled');
    cy.get('@points.all').should('have.length', 1);
    cy.contains('button', 'Clear all').click();
    cy.get('[data-testid="points-search"] input').type('Surface');
    cy.contains('button[type="submit"]', /^Search$/).click();
    cy.wait('@points')
      .its('request.query')
      .should('include', { query: 'Surface' });
  });

  it('keeps unclassified points searchable with the type filter unset', () => {
    cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
      req.reply({
        points: [
          { ...surfacePoint, id: 200, label: 'Écho', underground: null }
        ],
        total: 1,
        page: Number(req.query.page),
        size: Number(req.query.size)
      });
    }).as('searchPoints');
    visit('/points');
    cy.wait('@searchPoints');
    cy.get('[data-testid="points-search"] input').type('echo{enter}');
    cy.wait('@searchPoints')
      .its('request.query')
      .should('include', { query: 'echo' })
      .and('not.have.property', 'underground');
    cy.contains('1 result').should('be.visible');
    cy.contains('td', 'Écho').should('be.visible');
    cy.contains('th', /^Underground$/)
      .invoke('index')
      .then(columnIndex => {
        cy.contains('tr', 'Écho')
          .find('td')
          .eq(columnIndex)
          .should('have.text', '-');
      });
  });

  it('searches the server-side catalogue on mobile', () => {
    cy.viewport('iphone-x');
    visit('/points', { isMobile: true });
    cy.wait('@points');
    cy.get('a[href="/ui/points/6"]').should('be.visible');
    cy.contains('Underground station').should('be.visible');
    cy.contains('Surface station').should('be.visible');
    cy.get('[data-testid="points-search"] input').type('Surface');
    cy.contains('button', 'Advanced filters').click();
    cy.get('[role="combobox"][aria-label="Country"]').click();
    cy.contains('[role="option"]', /^France$/).click();
    cy.get('input[aria-label="Region"]').type('Occitanie');
    cy.contains('button[type="submit"]', /^Search$/).click();
    cy.wait('@points').its('request.query').should('include', {
      query: 'Surface',
      country: 'FR',
      region: 'Occitanie',
      page: '1'
    });
    cy.contains('Underground station').should('not.exist');
    cy.contains('Surface station').should('be.visible');
    cy.contains('button', 'Clear all').click();
    cy.contains('button', 'Advanced filters').should(
      'have.attr',
      'aria-expanded',
      'false'
    );
    cy.contains('Underground station').should('exist');
    cy.contains('Surface station').should('exist');
  });

  it('selects a network for an underground point and never requests coordinates', () => {
    cy.loginAs();
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/search' },
      {
        body: {
          results: [
            { id: '11', name: 'Test cave', _type: 'caves', nbEntrances: 2 }
          ]
        }
      }
    ).as('caves');
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/points' },
      {
        body: undergroundPoint
      }
    ).as('create');
    visit('/entity/add/point');
    cy.get('[data-testid="point-form"]', { timeout: 15000 }).should(
      'be.visible'
    );
    cy.get('[data-testid="point-label"] input').type('Underground station');
    cy.get(
      '[data-testid="point-description-input"] textarea[name="description"]'
    ).type('  Near the lake  ');
    setUnderground(false);
    setUnderground(true);
    cy.get('[name="latitude"]').should('not.exist');
    cy.get('[name="longitude"]').should('not.exist');
    cy.get('[data-testid="point-form"] input[role="combobox"]').type(
      'Test cave'
    );
    cy.wait('@caves');
    cy.contains('[role="option"]', 'Test cave').click();
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@create').its('request.body').should('deep.equal', {
      label: 'Underground station',
      description: 'Near the lake',
      underground: true,
      networkId: 11
    });
    cy.location('pathname').should('eq', '/ui/points/5');
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
    cy.contains('Test cave').should('exist');
  });

  it('requires a surface position, accepts zero and draws the violet pin', () => {
    cy.loginAs();
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/points' },
      { body: surfacePoint }
    ).as('create');
    visit('/entity/add/point');
    cy.get('[data-testid="point-label"] input').type('Surface station');
    cy.get(
      '[data-testid="coordinate-map-marker"] [data-testid="point-map-marker"] path'
    ).should('have.attr', 'fill', '#7b1fa2');
    setUnderground(false);
    cy.get('[data-testid="point-submit"]').click();
    cy.get('@create.all').should('have.length', 0);
    cy.get('[name="latitude"]').type('91');
    cy.get('[name="longitude"]').type('181');
    cy.get('[data-testid="point-submit"]').click();
    cy.get('@create.all').should('have.length', 0);
    cy.get('[name="latitude"]').clear();
    cy.get('[name="latitude"]').type('0');
    cy.get('[name="longitude"]').clear();
    cy.get('[name="longitude"]').type('0');
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@create').its('request.body').should('deep.equal', {
      label: 'Surface station',
      underground: false,
      latitude: 0,
      longitude: 0
    });
    cy.location('pathname').should('eq', '/ui/points/6');
    cy.get('[data-testid="point-map"] .point-marker path').should(
      'have.attr',
      'fill',
      '#7b1fa2'
    );

    visit('/points/6/edit');
    cy.get(
      '[data-testid="coordinate-map-marker"] [data-testid="point-map-marker"] path'
    ).should('have.attr', 'fill', '#7b1fa2');
  });

  it('shows the latest observations and the full count in the Science tab', () => {
    cy.loginAs({ groups: ['Administrator'] });
    const observationDate = '2021-01-01T00:00:00.000Z';
    cy.intercept('GET', '**/api/v1/points/6', {
      body: {
        ...surfacePoint,
        observationCount: 24,
        observations: Array.from({ length: 20 }, (_, index) => ({
          id: 24 - index,
          observationDate,
          observationTypeCode: index ? 'pollution' : 'physical_measurements'
        }))
      }
    });
    visit('/points/6?tab=science');
    cy.get('[data-testid="page-tab-science"]').should('contain', '24');
    cy.get('#observations [role="alert"]').should(
      'contain.text',
      'Science data integration in progress.'
    );
    cy.contains('Showing the 20 most recent observations out of 24.').should(
      'be.visible'
    );
    cy.get('ul[aria-label="Observations"] > li')
      .should('have.length', 20)
      .first()
      .should('contain', 'Physical measurements (#24)')
      .find('time')
      .should('have.attr', 'datetime', observationDate);
    cy.contains('Pollution (#5)').should('exist');
  });

  it('shows the empty Science tab for a point without observations', () => {
    cy.loginAs({ groups: ['Administrator'] });
    visit('/points/5');
    cy.get('[data-testid="page-tab-science"]').click();
    cy.contains('No observations have been recorded for this point.').should(
      'be.visible'
    );
  });

  it('hides the Science tab and its observations from visitors and moderators', () => {
    cy.intercept('GET', '**/api/v1/points/6', {
      body: {
        ...surfacePoint,
        observationCount: 1,
        observations: [{ id: 8, observationTypeCode: 'pollution' }]
      }
    });

    const checkScienceIsHidden = () => {
      cy.get('[data-testid="page-tab-information"]').should(
        'have.attr',
        'aria-selected',
        'true'
      );
      cy.get('[data-testid="page-tab-science"]').should('not.exist');
      cy.contains('Pollution (#8)').should('not.exist');
    };

    visit('/points/6?tab=science');
    checkScienceIsHidden();

    cy.loginAs({ groups: ['Moderator'] });
    visit('/points/6?tab=science');
    checkScienceIsHidden();
  });

  it('displays and edits a single optional description through the point', () => {
    cy.loginAs();
    let point = {
      ...surfacePoint,
      descriptions: [
        {
          id: 15,
          title: 'Old contribution',
          body: 'Legacy description',
          language: 'eng'
        }
      ]
    };
    cy.intercept('GET', '**/api/v1/points/6', req => req.reply(point));
    cy.intercept('PATCH', '**/api/v1/points/6', req => {
      point = { ...point, description: req.body.description };
      req.reply(point);
    }).as('updateDescription');

    visit('/points/6');
    cy.get('#description').should(
      'contain',
      'There is currently no description for this point.'
    );
    cy.get('#description').should('not.contain', 'Old contribution');
    cy.get('#description').contains('button', 'New').should('not.exist');
    visit('/points/6/edit');
    cy.get(
      '[data-testid="point-description-input"] textarea[name="description"]'
    )
      .should('have.value', '')
      .type('A **fixed station** for repeat measurements.');
    cy.contains('[role="tab"]', 'Preview').click();
    cy.get('[role="tabpanel"] strong').should('have.text', 'fixed station');
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@updateDescription')
      .its('request.body.description')
      .should('eq', 'A **fixed station** for repeat measurements.');
    cy.get('#description strong').should('have.text', 'fixed station');
    cy.get('#description').should(
      'contain',
      'A fixed station for repeat measurements.'
    );

    visit('/points/6/edit');
    cy.get(
      '[data-testid="point-description-input"] textarea[name="description"]'
    ).clear();
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@updateDescription')
      .its('request.body.description')
      .should('be.null');
    cy.get('#description').should(
      'contain',
      'There is currently no description for this point.'
    );
  });

  it('detaches an underground point only on an explicit clear', () => {
    cy.loginAs();
    cy.intercept('PATCH', '**/api/v1/points/5', {
      body: { ...undergroundPoint, association: null }
    }).as('update');
    visit('/points/5/edit');
    cy.get('[data-testid="point-form"] input[role="combobox"]')
      .should('have.value', 'Test cave')
      .focus();
    cy.get('[data-testid="point-form"] button[aria-label="Clear"]').click();
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@update').its('request.body').should('deep.equal', {
      label: undergroundPoint.label,
      underground: true,
      networkId: null
    });
  });
  it('preserves form values after an API failure and omits underground coordinates on edit', () => {
    cy.loginAs();
    cy.intercept(
      { method: 'PATCH', pathname: '/api/v1/points/5' },
      {
        statusCode: 400,
        body: { message: 'Test validation error' }
      }
    ).as('update');
    visit('/points/5/edit');
    cy.get('[data-testid="point-label"] input').clear();
    cy.get('[data-testid="point-label"] input').type('New label');
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@update').its('request.body').should('deep.equal', {
      label: 'New label',
      underground: true
    });
    cy.contains('Test validation error').should('be.visible');
    cy.get('[data-testid="point-label"] input').should(
      'have.value',
      'New label'
    );
    cy.get('[name="latitude"]').should('not.exist');
  });

  it('lets a legacy point become underground and saves without exposing its old coordinates', () => {
    cy.loginAs();
    let point = { ...undergroundPoint, underground: null };
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/5' }, req =>
      req.reply(point)
    );
    cy.intercept({ method: 'PATCH', pathname: '/api/v1/points/5' }, req => {
      point = { ...point, ...req.body };
      req.reply(point);
    }).as('classify');
    visit('/points/5/edit');
    cy.get('[data-testid="point-form"]', { timeout: 15000 }).should(
      'be.visible'
    );
    cy.get('[data-testid="point-underground"]').should('not.be.checked');
    setUnderground(true);
    cy.get('[name="latitude"]').should('not.exist');
    cy.get('[data-testid="point-submit"]').click();
    cy.wait('@classify').its('request.body').should('deep.equal', {
      label: undergroundPoint.label,
      underground: true
    });
    cy.location('pathname').should('eq', '/ui/points/5');
    cy.contains('Test cave').should('be.visible');
    cy.get('[data-testid="point-map"] .point-marker').should('be.visible');
  });

  it('creates a new document from a point and automatically associates it', () => {
    cy.loginAs();
    let referencedPoint = {
      id: undergroundPoint.id,
      label: undergroundPoint.label
    };
    cy.intercept('GET', '**/api/v1/documents/types*', {
      body: { documentTypes: [{ id: 13, name: 'Topographic Drawing' }] }
    });
    cy.intercept('GET', '**/api/v1/languages*', {
      body: { languages: [{ id: 'eng', part1: 'en', refName: 'English' }] }
    });
    [
      ['licenses', 'licenses'],
      ['file-formats', 'fileFormats'],
      ['documents/identifierTypes', 'identifierTypes'],
      ['documents/subjects', 'subjects']
    ].forEach(([path, key]) => {
      cy.intercept(
        { method: 'GET', pathname: `/api/v1/${path}` },
        { body: { [key]: [] } }
      );
    });
    cy.intercept('POST', '**/api/v1/documents', {
      body: {
        document: { ...document, id: 21, title: 'New point document' }
      }
    }).as('createPointDocument');
    cy.intercept('PUT', '**/api/v1/points/5/documents/21', {
      body: {}
    }).as('linkCreatedDocument');
    cy.intercept('GET', '**/api/v1/documents/21', req =>
      req.reply({
        ...document,
        id: 21,
        title: 'New point document',
        point: referencedPoint
      })
    );
    cy.intercept('DELETE', '**/api/v1/points/5/documents/21', req => {
      referencedPoint = null;
      req.reply({ statusCode: 200, body: {} });
    }).as('unlinkCreatedDocument');
    visit('/points/5?tab=documents');
    cy.get('#documents').within(() => {
      cy.contains('There are no documents associated with this point.').should(
        'be.visible'
      );
      cy.contains('button', /^New$/).click();
    });
    cy.location('search').should('eq', '?pointId=5');
    cy.contains(
      'This document will be linked to point: Underground station'
    ).should('be.visible');
    cy.contains(
      '[data-testid="document-type-name"]',
      'Topographic Drawing'
    ).click();
    cy.get('[data-testid="document-title"] input').type('New point document');
    cy.contains('button', 'Add me as an author').click();
    cy.clickDocumentSubmit();
    cy.get('[role="dialog"]').contains('button', 'Submit anyway').click();
    cy.wait('@createPointDocument');
    cy.wait('@linkCreatedDocument');
    cy.get('@linkCreatedDocument.all').should('have.length', 1);
    cy.contains('button', /^Finish$/).click();
    cy.location('pathname').should('eq', '/ui/points/5');
    visit('/documents/21');
    cy.get('a[href="/ui/points/5"]').should('contain', undergroundPoint.label);
    cy.get('a[href="/ui/points/5"] img[alt="Point"]').should('be.visible');
    cy.get('button[aria-label="unlink Underground station"]').should(
      'not.exist'
    );
    cy.loginAs({ groups: ['Moderator'] });
    visit('/documents/21');
    cy.get('button[aria-label="unlink Underground station"]').click();
    cy.get('[role="dialog"]')
      .contains('button', /^Unlink$/)
      .click();
    cy.wait('@unlinkCreatedDocument');
    cy.get('a[href="/ui/points/5"]').should('not.exist');
  });

  it('mounts the full embedded bibliography for print before visiting the tab', () => {
    const documents = Array.from({ length: 21 }, (_, index) => ({
      ...document,
      id: index + 20,
      type: 'Report',
      title: `Report ${index + 1}`,
      datePublication: `${2025 - index}-01-01`
    }));
    cy.intercept('GET', '**/api/v1/points/5', {
      body: { ...undergroundPoint, documents }
    });

    visit('/points/5');
    cy.get('[data-testid="point-overview"]').should('be.visible');
    // Print CSS reveals every panel, including the unvisited bibliography.
    cy.get('#documents').should('exist').and('not.be.visible');
    cy.get('#documents article').should('have.length', 21);
    if (Cypress.isBrowser({ family: 'chromium' })) {
      cy.get('#documents').then(async panel => {
        const emulate = media =>
          Cypress.automation('remote:debugger:protocol', {
            command: 'Emulation.setEmulatedMedia',
            params: { media }
          });
        try {
          await emulate('print');
          expect(panel.find('article:visible')).to.have.length(21);
        } finally {
          await emulate('');
        }
      });
    }
    cy.get('[data-testid="page-tab-documents"]').click();
    cy.contains('#documents h3', 'Bibliography').should('contain.text', '21');
    cy.get('#documents article:visible').should('have.length', 10);
    cy.contains('#documents button', 'Show more').click();
    cy.contains('#documents article a', 'Report 21').should('be.visible');
    cy.get('[data-testid="page-tab-information"]').click();
    cy.get('[data-testid="page-tab-documents"]').click();
    cy.get('#documents article:visible').should('have.length', 21);
    cy.get('@pointDocuments.all').should('have.length', 0);
  });

  it('associates documents and refreshes the point, then unlinks as moderator', () => {
    cy.loginAs({ groups: ['Moderator'] });
    let documents = [];
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/5' }, req =>
      req.reply({ ...undergroundPoint, documents })
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/advanced-search' },
      {
        body: { results: [document], totalResults: 1 }
      }
    ).as('searchDocuments');
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/points/5/documents/20' },
      req => {
        documents = [document];
        req.reply({ statusCode: 204 });
      }
    ).as('link');
    cy.intercept(
      { method: 'DELETE', pathname: '/api/v1/points/5/documents/20' },
      req => {
        documents = [];
        req.reply({ statusCode: 204 });
      }
    ).as('unlink');
    visit('/points/5?tab=documents');
    cy.get('[data-testid="associate-documents-button"]').click();
    cy.contains('button', /^Search$/).click();
    cy.wait('@searchDocuments');
    cy.contains('tr', 'Point survey').find('input[type="checkbox"]').check();
    cy.contains('button', 'Associate 1 document').click();
    cy.wait('@link');
    cy.contains('a', 'Point survey').should('be.visible');
    cy.get('[data-testid="page-tab-documents"]').should('contain.text', '1');
    cy.get('#documents [aria-label="Unlink this document"]').click();
    cy.get('[role="dialog"]').contains('button', 'Yes').click();
    cy.wait('@unlink');
    cy.contains('There are no documents associated with this point.').should(
      'be.visible'
    );
  });

  it('soft-deletes as moderator and keeps the deleted Point restorable', () => {
    cy.loginAs({ groups: ['Moderator'] });
    let point = undergroundPoint;
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/5' }, req =>
      req.reply(point)
    );
    cy.intercept({ method: 'DELETE', pathname: '/api/v1/points/5' }, req => {
      expect(req.query).not.to.have.property('isPermanent');
      expect(req.query).not.to.have.property('entityId');
      point = { ...undergroundPoint, isDeleted: true };
      req.reply(point);
    }).as('delete');
    visit('/points/5');
    cy.get('button[aria-label="Delete"]').click();
    cy.get('[role="dialog"] input').should('not.exist');
    cy.get('[role="dialog"]')
      .contains('button', /^Delete$/)
      .click();
    cy.wait('@delete');
    cy.location('pathname').should('eq', '/ui/points/5');
    cy.contains('has been deleted').should('be.visible');
    cy.contains('button', 'Restore').should('be.visible');

    cy.loginAs({ groups: ['User'] });
    visit('/points/5');
    cy.get('button[aria-label="Delete"]').should('not.exist');
    cy.contains('Permanently delete').should('not.exist');
  });

  it('keeps a permanent deletion conflict visible without offering a merge', () => {
    cy.loginAs({ groups: ['Administrator'] });
    cy.intercept('GET', '**/api/v1/points/5', {
      body: { ...undergroundPoint, isDeleted: true }
    });
    cy.intercept('DELETE', '**/api/v1/points/5*', {
      statusCode: 409,
      body: {
        code: 'E_POINT_HAS_DEPENDENCIES',
        metadata: { observations: [8], riggings: [], histories: [] }
      }
    }).as('conflict');
    visit('/points/5');
    cy.contains('button', 'Permanently delete').click();
    cy.get('[role="dialog"]').within(() => {
      cy.get('input').should('not.exist');
      cy.contains('button', 'Permanently delete').click();
    });
    cy.wait('@conflict');
    cy.get('[role="dialog"]').should(
      'contain',
      'This point is still linked to observations'
    );
    cy.location('pathname').should('eq', '/ui/points/5');
  });

  it('keeps the entity layout on a missing point and retries from the active tab', () => {
    let pointExists = false;
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/999' }, req => {
      if (pointExists) {
        req.reply({ ...undergroundPoint, id: 999 });
      } else {
        req.reply({ statusCode: 404, body: { message: 'Point not found.' } });
      }
    }).as('missingPoint');
    visit('/points/999?tab=documents');
    cy.wait('@missingPoint');
    cy.contains('[role="tab"]', 'Information').should('be.visible');
    cy.contains('[role="tab"]', 'Documents').should('be.visible');
    cy.get('h1').should('have.text', '');
    cy.get('[data-testid="entity-page-state"]')
      .filter(':visible')
      .should('contain', 'Point not found.');
    cy.then(() => {
      pointExists = true;
    });
    cy.get('[data-testid="entity-page-state"]')
      .filter(':visible')
      .contains('button', 'Retry')
      .click();
    cy.wait('@missingPoint');
    cy.get('h1').should('contain', undergroundPoint.label);
    cy.get('[data-testid="entity-page-state"]').should('not.exist');
    cy.contains('There are no documents associated with this point.').should(
      'be.visible'
    );
  });

  it('restores deleted Points as moderator and permanently deletes as administrator', () => {
    cy.loginAs({ groups: ['Moderator'] });
    let point = { ...undergroundPoint, isDeleted: true };
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/5' }, req =>
      req.reply(point)
    );
    cy.intercept('POST', '**/api/v1/points/5/restore', req => {
      point = { ...undergroundPoint, isDeleted: false };
      req.reply(point);
    }).as('restore');
    visit('/points/5');
    cy.contains('has been deleted').should('be.visible');
    cy.contains('button', 'Restore').click();
    cy.wait('@restore');
    cy.contains('has been deleted').should('not.exist');
    cy.contains('Permanently delete').should('not.exist');

    cy.then(() => {
      point = { ...undergroundPoint, isDeleted: true };
    });
    cy.loginAs({ groups: ['Administrator'] });
    cy.intercept({ method: 'DELETE', pathname: '/api/v1/points/5' }, req => {
      expect(req.query.isPermanent).to.eq('1');
      expect(req.query).not.to.have.property('entityId');
      req.reply(point);
    }).as('permanentDelete');
    visit('/points/5');
    cy.contains('button', 'Permanently delete').click();
    cy.get('[role="dialog"]').contains('button', 'Permanently delete').click();
    cy.wait('@permanentDelete');
    cy.location('pathname').should('eq', '/ui/points');
  });
});
