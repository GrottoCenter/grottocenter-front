import L from 'leaflet';

const files = ['first', 'second'].map((name, index) => ({
  id: index + 10,
  fileName: `${name}.jpg`,
  isValidated: true,
  completePath: `https://images.example.org/originals/${name}.jpg`,
  thumbnails: { small: `https://images.example.org/thumbnails/${name}.webp` }
}));
const entrance = {
  id: 1,
  name: 'Featured entrance',
  language: 'eng',
  latitude: 45.5,
  longitude: 5.5,
  altitude: 100,
  city: 'Corrençon-en-Vercors',
  region: 'Auvergne-Rhône-Alpes',
  locations: [],
  descriptions: [],
  histories: [],
  riggings: [],
  comments: [],
  cave: {
    id: 2,
    name: 'Featured entrance',
    language: 'eng',
    depth: 0,
    length: 0,
    temperature: 0,
    entrances: [{ id: 1 }]
  },
  documents: [
    {
      id: 3,
      title: 'Entrance photos',
      type: 'Image',
      files,
      authors: [],
      authorsOrganization: []
    }
  ],
  featuredFile: files[1]
};
const featuredImage = {
  id: entrance.id,
  name: entrance.name,
  isDeleted: false,
  redirectTo: null,
  featuredFile: entrance.featuredFile
};
const imageBody =
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="640"><rect width="320" height="640" fill="#7c9a6c"/></svg>';
const visit = (path, { camera = false, language = 'en' } = {}) =>
  cy.visit(path, {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', language);
      win.localStorage.setItem('mapTourSeen_v2', 'true');
      win.localStorage.setItem(
        'grottocenter_selectedLayers',
        JSON.stringify({
          entrances: true,
          networks: false,
          massifs: false,
          organizations: false
        })
      );
      win.localStorage.removeItem('grottocenter_activeEntranceFilters');
      win.localStorage.removeItem('grottocenter_activeQualityFilters');
      win.localStorage.setItem('grottocenter_minInterest', '0');
      if (camera) {
        const matchMedia = win.matchMedia.bind(win);
        cy.stub(win, 'matchMedia').callsFake(query => {
          const result = matchMedia(query);
          if (query === '(pointer: coarse)') {
            Object.defineProperty(result, 'matches', { value: true });
          }
          return result;
        });
      }
    }
  });

const clickEntranceMarker = () =>
  cy
    .get('.leaflet-map-pane')
    .should('not.have.class', 'leaflet-pan-anim')
    .then(() => {
      cy.get('.leaflet-container').then(([container]) => {
        const bounds = container.getBoundingClientRect();
        const win = container.ownerDocument.defaultView;
        const { lat, lng, zoom } = JSON.parse(
          win.localStorage.getItem('grottocenter_map_position')
        );
        // Autopan moves the marker away from the map's center. Project its
        // coordinates against the saved viewport before clicking the canvas.
        const offset = L.CRS.EPSG3857.latLngToPoint(
          L.latLng(45.5, 5.5),
          zoom
        ).subtract(L.CRS.EPSG3857.latLngToPoint(L.latLng(lat, lng), zoom));
        cy.get('.leaflet-overlay-pane canvas', { timeout: 20000 }).trigger(
          'click',
          {
            clientX: bounds.left + bounds.width / 2 + offset.x,
            clientY: bounds.top + bounds.height / 2 + offset.y,
            scrollBehavior: false
          }
        );
      });
    });

const mockMap = () => {
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/geoloc/entrancesCoordinates' },
    { body: [[5.5, 45.5, 1, 0, null]] }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/geoloc/entrances' },
    {
      body: [
        {
          id: 1,
          name: entrance.name,
          latitude: 45.5,
          longitude: 5.5,
          city: entrance.city,
          region: entrance.region,
          depth: 120,
          length: 2500
        }
      ]
    }
  ).as('markers');
};

const visitMap = () => {
  mockMap();
  visit('/map/45.5,5.5,16');
  cy.wait('@markers', { requestTimeout: 20000 });
};

const formCoordinate = label =>
  cy
    .contains('label', label)
    .invoke('attr', 'for')
    .then(id => cy.get('input').filter((_index, input) => input.id === id));

const recordVisiblePopupLayouts = () => {
  const frames = [];
  let stop;
  cy.window().then(win => {
    let frameId;
    const sample = () => {
      const popup = win.document.querySelector('.leaflet-popup');
      if (popup && win.getComputedStyle(popup).visibility === 'visible') {
        const bounds = popup.getBoundingClientRect();
        frames.push({
          width: Math.round(bounds.width),
          height: Math.round(bounds.height),
          layout: popup.querySelector('.map-popup-entrance')?.dataset
            .photoLayout,
          hasLoadedImage: Boolean(
            popup.querySelector('[data-testid="entrance-popup-photo"] img')
              ?.naturalWidth
          )
        });
      }
      frameId = win.requestAnimationFrame(sample);
    };
    frameId = win.requestAnimationFrame(sample);
    stop = () => win.cancelAnimationFrame(frameId);
  });
  return { frames, stop: () => stop() };
};

const nextPaint = () =>
  cy
    .window()
    .then(
      win =>
        new Cypress.Promise(resolve =>
          win.requestAnimationFrame(() => win.requestAnimationFrame(resolve))
        )
    );

const expectPopupLayout = (layout, croppedRatio = null) => {
  cy.get('[data-testid="entrance-popup"]')
    .should('have.attr', 'data-photo-layout', layout)
    .and(popup => {
      const root = popup[0];
      const bounds = root.closest('.leaflet-popup').getBoundingClientRect();
      const mapBounds = root
        .closest('.leaflet-container')
        .getBoundingClientRect();
      expect(bounds.left).to.be.at.least(mapBounds.left);
      expect(bounds.right).to.be.at.most(mapBounds.right);
      expect(bounds.top).to.be.at.least(mapBounds.top);
      expect(bounds.bottom).to.be.at.most(
        Math.min(mapBounds.bottom, root.ownerDocument.defaultView.innerHeight)
      );
      const photo = root
        .querySelector('[data-testid="entrance-popup-photo"]')
        .getBoundingClientRect();
      const details = root.querySelector('.map-popup-details');
      expect(details.scrollWidth).to.be.at.most(details.clientWidth);
      const detailsBounds = details.getBoundingClientRect();
      if (layout === 'side') {
        expect(photo.right).to.be.at.most(detailsBounds.left);
      } else {
        expect(photo.bottom).to.be.at.most(detailsBounds.top);
      }
    });
  cy.get('[data-testid="entrance-popup-photo"] img')
    .should('be.visible')
    .and('have.css', 'object-fit', croppedRatio ? 'cover' : 'contain')
    .and('have.css', 'border-top-left-radius', '8px')
    .and(image => {
      const [img] = image;
      const imageRatio = img.naturalWidth / img.naturalHeight;
      const frameRatio = croppedRatio ?? imageRatio;
      const bounds = img.getBoundingClientRect();
      const maxHeight = parseFloat(
        img
          .closest('.leaflet-popup')
          .style.getPropertyValue('--map-popup-photo-height')
      );
      // Leaflet's transforms can add subpixel rounding to the measured size.
      expect(bounds.height).to.be.at.most(maxHeight + 0.5);
      if (frameRatio <= 1) expect(bounds.height).to.be.at.most(160.5);
      const popupWidth = img
        .closest('[data-testid="entrance-popup"]')
        .getBoundingClientRect().width;
      expect(bounds.width).to.be.at.most(popupWidth + 0.5);
      if (frameRatio >= 1) {
        expect(bounds.width).to.be.closeTo(
          Math.min(popupWidth, maxHeight * frameRatio),
          1
        );
      }
      expect(bounds.width / bounds.height).to.be.closeTo(frameRatio, 0.01);
    });
  cy.get('[aria-label="Close popup"]').should('be.visible');
};

describe('Entrance featured image', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: [{ id: 'eng', refName: 'English' }] }
    );
    cy.intercept(
      { method: 'GET', pathname: /\/api\/v1\/geoloc\/.*Coordinates$/ },
      { body: [] }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/geoloc/entrances' },
      { body: [] }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1' },
      { body: entrance }
    ).as('entrance');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
      { body: featuredImage }
    ).as('featuredImage');
    cy.intercept('https://images.example.org/thumbnails/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody
    }).as('thumbnail');
    cy.intercept('https://images.example.org/originals/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody
    }).as('original');
  });

  [1440, 768, 390].forEach(width => {
    it(`shows the image section and its preview without changing the selection at width ${width}`, () => {
      cy.viewport(width, 900);
      cy.loginAs();
      visit('/entrances/1/edit');
      cy.get('[data-testid="featured-image-toggle"]', { timeout: 20000 })
        .should('be.visible')
        .and(element => {
          if (width < 600) {
            const sectionWidth = element
              .closest('[data-testid="featured-image-select"]')
              .width();
            expect(element.outerWidth()).to.be.closeTo(sectionWidth, 1);
          } else {
            expect(element.outerWidth()).to.be.at.most(256);
          }
        })
        .click();
      cy.get('[data-testid="featured-image-toggle"]').should('not.be.visible');
      cy.get('[data-testid="featured-image-options"]').should('be.visible');
      cy.get('[data-testid="featured-image-select"]').within(() => {
        cy.get('[role="radiogroup"] input').should('have.length', 3);
        cy.get('[role="radiogroup"]').should('not.contain.text', 'first.jpg');
        cy.get('[role="radiogroup"] label').each(card => {
          expect(card.width()).to.be.at.most(208);
        });
        cy.get(
          '[role="radiogroup"] [aria-label="Preview Entrance photos — Image 1 of 2"]'
        ).click();
      });
      cy.get('[data-testid="lightbox-image"]').should(
        'have.attr',
        'src',
        files[0].completePath
      );
      cy.get('[aria-label="Close"]').click();
      cy.get('[data-testid="featured-image-select"] input[value="11"]').should(
        'be.checked'
      );
      cy.get('[data-testid="featured-image-select"] input[value=""]').check();
      cy.contains('button', 'Close').click();
      cy.get('[data-testid="featured-image-options"]').should('not.exist');
      cy.get('[data-testid="featured-image-toggle"]').should(
        'contain.text',
        'No featured image'
      );
      cy.get('[data-testid="featured-image-select"]').should(element => {
        expect(element[0].scrollWidth).to.be.at.most(element[0].clientWidth);
      });
    });

    it(`opens the common gallery on the chosen file at width ${width}`, () => {
      cy.viewport(width, 900);
      visit('/entrances/1');
      cy.get('[data-testid="entrance-featured-image"]', { timeout: 20000 })
        .should('be.visible')
        .and('have.attr', 'data-photo-orientation', 'portrait');
      cy.get('[data-testid="entrance-featured-image"] img')
        .should('be.visible')
        .and('have.css', 'object-fit', 'contain')
        .and('have.css', 'border-top-left-radius', '8px')
        .and(image => {
          expect(image[0].naturalHeight).to.be.greaterThan(
            image[0].naturalWidth
          );
          const photo = image[0].getBoundingClientRect();
          const button = image[0].closest('button');
          const frame = button.getBoundingClientRect();
          const visitPanel = button.closest('[data-testid="entrance-visit"]');
          const summary = button.previousElementSibling.getBoundingClientRect();
          const location = visitPanel.ownerDocument.querySelector(
            '[data-testid="entrance-location"]'
          );
          const map = location.querySelector('.leaflet-container');
          const visitBounds = visitPanel.getBoundingClientRect();
          const locationBounds = location.getBoundingClientRect();
          expect(summary.right).to.be.at.most(frame.left);
          expect(frame.height).to.be.at.most(176);
          if (width === 1440) {
            expect(locationBounds.right).to.be.at.most(visitBounds.left);
            expect(map.clientHeight).to.be.at.least(400);
          } else if (width === 390) {
            expect(visitBounds.bottom).to.be.at.most(locationBounds.top);
            expect(map.clientHeight).to.be.closeTo(248, 1);
          }
          expect(photo.width / photo.height).to.be.closeTo(
            image[0].naturalWidth / image[0].naturalHeight,
            0.01
          );
          expect(frame.width).to.be.closeTo(photo.width, 1);
          expect(frame.height).to.be.closeTo(photo.height, 1);
        });
      cy.get('[data-testid="entrance-location"]').should(location => {
        expect(location[0].scrollWidth).to.be.at.most(location[0].clientWidth);
      });
      cy.get('[data-testid="entrance-location"]')
        .contains('a', 'Open map')
        .should('be.visible')
        .and('have.attr', 'href', '/ui/map/45.5,5.5,16?entity=entrance:1');
      cy.get(
        '[data-testid="entrance-upload-photo"], [data-testid="entrance-camera-photo"]'
      ).should('not.exist');
      cy.contains('a', 'Map and access').should('not.exist');
      cy.get('@original.all').should('have.length', 0);
      cy.get('[data-testid="entrance-featured-image"]').click();
      cy.get('[data-testid="lightbox-image"]').should(
        'have.attr',
        'src',
        files[1].completePath
      );
      if (width < 600) cy.swipeLightbox('previous');
      else cy.get('[aria-label="Previous image"]').click();
      cy.get('[data-testid="lightbox-image"]').should(
        'have.attr',
        'src',
        files[0].completePath
      );
      cy.get('[aria-label="Close"]').click();
      cy.get('[data-testid="lightbox-image"]').should('not.exist');
    });

    it(`fits a landscape photo without letterboxing at width ${width}`, () => {
      cy.viewport(width, 900);
      cy.intercept('https://images.example.org/thumbnails/**', {
        headers: { 'content-type': 'image/svg+xml' },
        body: imageBody.replaceAll(
          'width="320" height="640"',
          'width="640" height="480"'
        )
      });
      visit('/entrances/1');
      cy.get('[data-testid="entrance-featured-image"] img', {
        timeout: 20000
      })
        .should('be.visible')
        .and(image => {
          expect(image[0].naturalWidth).to.be.greaterThan(0);
          const photo = image[0].getBoundingClientRect();
          const button = image[0].closest('button');
          const frame = button.getBoundingClientRect();
          const visitPanel = button.closest('[data-testid="entrance-visit"]');
          const summary = button.previousElementSibling.getBoundingClientRect();
          const container = button.parentElement.getBoundingClientRect();
          expect(button.dataset.photoOrientation).to.equal('landscape');
          // Firefox can round the nested rectangles to different subpixels.
          expect(frame.right).to.be.at.most(
            visitPanel.getBoundingClientRect().right + 1
          );
          // Density-corrected intrinsic sizes and layout can round independently.
          expect(photo.height).to.be.closeTo((photo.width * 3) / 4, 1);
          expect(frame.width).to.be.closeTo(photo.width, 1);
          expect(frame.height).to.be.closeTo(photo.height, 1);
          if (width === 1440) {
            expect(frame.height).to.be.at.most(176);
            expect(summary.right).to.be.at.most(frame.left);
          } else if (width === 390) {
            expect(summary.bottom).to.be.at.most(frame.top);
            expect(frame.width).to.be.closeTo(container.width, 1);
          }
        });
    });
  });

  it('uses a lightly cropped photo and groups the desktop details beside the map', () => {
    cy.viewport(1280, 900);
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1' },
      {
        body: {
          ...entrance,
          dangerFlooding: true,
          cave: { ...entrance.cave, depth: 40 },
          dataQuality: { total: 72 }
        }
      }
    );
    cy.intercept('https://images.example.org/thumbnails/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody.replaceAll(
        'width="320" height="640"',
        'width="600" height="400"'
      )
    });
    visit('/entrances/1');
    cy.get('[data-testid="entrance-featured-image"] img', { timeout: 20000 })
      .should('have.css', 'object-fit', 'cover')
      .and(([img]) => {
        expect(img.naturalWidth / img.naturalHeight).to.be.closeTo(3 / 2, 0.01);
        const frame = img.getBoundingClientRect();
        expect(frame.width / frame.height).to.be.closeTo(4 / 3, 0.01);
      });
    cy.get('[data-testid="entrance-location"]').should(([location]) => {
      const mapBounds = location
        .querySelector('.leaflet-container')
        .getBoundingClientRect();
      const coordinates = location.querySelector(
        '[aria-label="Copy coordinates"]'
      );
      expect(coordinates.getBoundingClientRect().bottom).to.be.at.most(
        mapBounds.top
      );
    });
    cy.get('[data-testid="entrance-visit"]').should(([visitPanel]) => {
      const [hazards, characteristics, quality] = [
        'entrance-hazards',
        'entrance-characteristics',
        'entrance-data-quality'
      ].map(testId =>
        visitPanel.ownerDocument
          .querySelector(`[data-testid="${testId}"]`)
          .getBoundingClientRect()
      );
      expect(hazards.top).to.be.at.least(
        visitPanel.getBoundingClientRect().bottom
      );
      expect(characteristics.top).to.be.at.least(hazards.bottom);
      expect(quality.top).to.be.at.least(characteristics.bottom);
      expect(quality.left).to.be.closeTo(hazards.left, 1);
    });
  });

  [390, 768].forEach(width => {
    it(
      `reserves a compact portrait footprint before the image loads at width ${width}`,
      { defaultCommandTimeout: 20000 },
      () => {
        cy.viewport(width, 900);
        // Firefox can reuse decoded images even while revalidating their requests.
        const thumbnailUrl = `https://images.example.org/thumbnails/loading-${width}.webp`;
        let releaseEntrance;
        const entranceReady = new Cypress.Promise(resolve => {
          releaseEntrance = resolve;
        });
        // Render the eager image only after visit finishes, so its held response
        // cannot block window load and prevent the assertions from running.
        cy.intercept(
          { method: 'GET', pathname: '/api/v1/entrances/1' },
          request =>
            entranceReady.then(() =>
              request.reply({
                body: {
                  ...entrance,
                  featuredFile: {
                    ...files[1],
                    thumbnails: { small: thumbnailUrl }
                  }
                }
              })
            )
        );
        let releaseImage;
        const imageReady = new Cypress.Promise(resolve => {
          releaseImage = resolve;
        });
        cy.intercept(thumbnailUrl, request =>
          imageReady.then(() =>
            request.reply({
              headers: { 'content-type': 'image/svg+xml' },
              body: imageBody.replaceAll(
                'width="320" height="640"',
                'width="640" height="320"'
              )
            })
          )
        ).as('loadingThumbnail');
        visit('/entrances/1');
        cy.then(() => releaseEntrance());
        cy.get('[data-testid="entrance-featured-image"]')
          .should(frame => {
            const bounds = frame[0].getBoundingClientRect();
            expect(frame.find('img')[0].naturalWidth).to.equal(0);
            const badge = frame
              .find('[data-testid="entrance-featured-image-badge"]')[0]
              .getBoundingClientRect();
            expect(badge.width).to.be.closeTo(28, 1);
            expect(badge.height).to.be.closeTo(28, 1);
            expect(badge.top).to.be.at.least(bounds.top);
            expect(badge.left).to.be.at.least(bounds.left);
            expect(badge.bottom).to.be.at.most(bounds.bottom);
            expect(badge.right).to.be.at.most(bounds.right);
            const style = frame[0].ownerDocument.defaultView.getComputedStyle(
              frame[0]
            );
            expect(bounds.height).to.be.closeTo(parseFloat(style.maxHeight), 1);
            expect(bounds.width / bounds.height).to.be.closeTo(3 / 4, 0.01);
          })
          .then(() => releaseImage());
        cy.wait('@loadingThumbnail');
        cy.get('[data-testid="entrance-featured-image"] img').should(image => {
          expect(image[0].naturalWidth).to.be.greaterThan(0);
          const photo = image[0].getBoundingClientRect();
          const button = image[0].closest('button');
          const frame = button.getBoundingClientRect();
          expect(photo.height).to.be.closeTo(photo.width / 2, 1);
          expect(frame.height).to.be.closeTo(photo.height, 1);
          expect(frame.width).to.be.closeTo(photo.width, 1);
        });
      }
    );
  });

  [
    ['16:9', 16 / 9],
    ['3:1', 3],
    ['6:1', 6],
    ['1:3', 1 / 3],
    ['1:6', 1 / 6],
    ['1:12', 1 / 12]
  ].forEach(([label, aspectRatio]) => {
    it(`keeps the gallery usable without an oversized badge for a ${label} photo`, () => {
      cy.viewport(768, 900);
      cy.intercept('https://images.example.org/thumbnails/**', {
        headers: { 'content-type': 'image/svg+xml' },
        body: imageBody.replaceAll(
          'width="320" height="640"',
          `width="${360 * aspectRatio}" height="360"`
        )
      });
      visit('/entrances/1');
      cy.get('[data-testid="entrance-featured-image"] img', {
        timeout: 20000
      })
        .should('have.css', 'object-fit', 'contain')
        .and(image => {
          expect(image[0].naturalWidth).to.be.greaterThan(0);
          const photo = image[0].getBoundingClientRect();
          const button = image[0].closest('button');
          const frame = button.getBoundingClientRect();
          expect(frame.width).to.be.at.least(24);
          expect(frame.height).to.be.at.least(24);
          const { maxHeight } =
            button.ownerDocument.defaultView.getComputedStyle(button);
          if (aspectRatio >= 1) {
            expect(frame.width).to.be.closeTo(
              Math.min(
                320,
                parseFloat(
                  button.ownerDocument.defaultView
                    .getComputedStyle(button.parentElement)
                    .gridTemplateColumns.split(' ')
                    .at(-1)
                ),
                parseFloat(maxHeight) * aspectRatio
              ),
              1
            );
            expect(frame.height).to.be.closeTo(
              Math.max(24, frame.width / aspectRatio),
              1
            );
          } else {
            expect(frame.height).to.be.closeTo(parseFloat(maxHeight), 1);
            expect(frame.width).to.be.closeTo(
              Math.max(24, frame.height * aspectRatio),
              1
            );
          }
          expect(photo.width).to.be.closeTo(frame.width, 1);
          expect(photo.height).to.be.closeTo(frame.height, 1);
        });
      cy.get('[data-testid="entrance-featured-image-badge"]')
        .should('be.visible')
        .and(badge => {
          const bounds = badge[0].getBoundingClientRect();
          const frame = badge[0].closest('button').getBoundingClientRect();
          expect(bounds.height).to.be.closeTo(18, 1);
          expect(bounds.top).to.be.at.least(frame.top);
          expect(bounds.left).to.be.at.least(frame.left);
          expect(bounds.bottom).to.be.at.most(frame.bottom);
          expect(bounds.right).to.be.at.most(frame.right);
        });
      cy.get('[data-testid="entrance-featured-image"]').click();
      cy.get('[data-testid="lightbox-image"]').should(
        'have.attr',
        'src',
        files[1].completePath
      );
    });
  });

  it('keeps Visit compact when empty and fits ratings and times at narrow widths', () => {
    const visitPanel = '[data-testid="entrance-visit"]';
    const visitTimes = '[data-testid="entrance-visit-times"]';
    const comments = [
      {
        id: 1,
        aestheticism: 8,
        eTTrail: '0:25:00',
        eTUnderground: '1:30:00'
      },
      {
        id: 2,
        aestheticism: 9,
        eTTrail: '1:10:00',
        eTUnderground: '5:45:00'
      }
    ];
    let hasVisitDetails = false;
    cy.loginAs({ groups: ['User'] });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/cavers/1' },
      {
        body: { id: 1, exploredEntrances: [] }
      }
    );
    cy.intercept({ method: 'GET', pathname: '/api/v1/entrances/1' }, request =>
      request.reply({
        body: {
          ...entrance,
          comments: hasVisitDetails ? comments : [],
          featuredFile: hasVisitDetails ? entrance.featuredFile : null
        }
      })
    );
    cy.intercept('https://images.example.org/thumbnails/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody.replaceAll(
        'width="320" height="640"',
        'width="640" height="480"'
      )
    });
    cy.viewport(1280, 720);
    visit('/entrances/1', { language: 'fr' });
    cy.get(visitPanel, { timeout: 20000 }).within(() => {
      cy.contains('Non évalué').should('be.visible');
      cy.contains('button', 'Commenter et évaluer').should('be.visible');
      cy.get(`${visitTimes}, [data-testid="entrance-featured-image"]`).should(
        'not.exist'
      );
    });
    cy.viewport(390, 720);
    cy.contains(`${visitPanel} button`, 'Commenter et évaluer').should(
      'be.visible'
    );

    cy.then(() => {
      hasVisitDetails = true;
    });
    cy.viewport(1280, 720);
    visit('/entrances/1', { language: 'fr' });
    cy.get(`${visitPanel} [data-photo-orientation="landscape"]`, {
      timeout: 20000
    }).should('be.visible');
    cy.contains(`${visitPanel} a`, '2 évaluations').should('be.visible');
    cy.get(`${visitTimes} > div`).should('have.length', 2);

    [390, 320].forEach(width => {
      cy.viewport(width, 720);
      cy.get(visitPanel).should(([panel]) => {
        const [approach, underground] =
          panel.querySelector(visitTimes).children;
        const photo = panel.querySelector(
          '[data-photo-orientation="landscape"]'
        );
        expect(panel.scrollWidth).to.be.at.most(panel.clientWidth);
        expect(approach.scrollWidth).to.be.at.most(approach.clientWidth);
        expect(underground.scrollWidth).to.be.at.most(underground.clientWidth);
        expect(underground.getBoundingClientRect().bottom).to.be.at.most(
          photo.getBoundingClientRect().top
        );
      });
    });
  });

  it('shows and updates my practice status beside the photo action', () => {
    cy.viewport(1280, 720);
    cy.loginAs({ groups: ['User'] });
    let status = 'none';
    let releaseProfile;
    const profileReady = new Cypress.Promise(resolve => {
      releaseProfile = resolve;
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/cavers/1' }, request =>
      profileReady.then(() =>
        request.reply({
          body: {
            id: 1,
            goalEntrances: status === 'goal' ? [{ id: 1 }] : [],
            exploredEntrances: status === 'explored' ? [{ id: 1 }] : []
          }
        })
      )
    );
    const endpoint = '/api/v1/entrances/1/cavers/1/practice';
    cy.intercept({ method: 'PUT', pathname: endpoint }, request => {
      status = request.body.status;
      request.reply({ statusCode: 204 });
    }).as('setPractice');
    cy.intercept({ method: 'DELETE', pathname: endpoint }, request => {
      status = 'none';
      request.reply({ statusCode: 204 });
    }).as('removePractice');

    visit('/entrances/1', { language: 'fr' });
    const visitPanel = '[data-testid="entrance-visit"]';
    const practiceButton = '[data-testid="entrance-practice"]';
    const checkTitleStatus = label => {
      cy.get('h1')
        .should('have.text', entrance.name)
        .parent()
        .contains('#1')
        .should($id => {
          const icon = $id[0].nextElementSibling;
          expect(icon.querySelector('title').textContent).to.equal(label);
          const idBounds = $id[0].getBoundingClientRect();
          const iconBounds = icon.getBoundingClientRect();
          expect(iconBounds.left).to.be.greaterThan(idBounds.right);
          expect(iconBounds.top).to.be.lessThan(idBounds.bottom);
          expect(iconBounds.bottom).to.be.greaterThan(idBounds.top);
        });
    };
    const photo = '[data-testid="entrance-upload-photo"]';
    const checkActionLayout = ({ allowWrap = false } = {}) => {
      cy.get(visitPanel).should(([panel]) => {
        const photoBounds = panel.querySelector(photo).getBoundingClientRect();
        const practiceBounds = panel
          .querySelector(practiceButton)
          .getBoundingClientRect();
        expect(practiceBounds.height).to.equal(photoBounds.height);
        expect(panel.scrollWidth).to.be.at.most(panel.clientWidth);
        if (allowWrap && practiceBounds.top < photoBounds.top) {
          expect(practiceBounds.bottom).to.be.at.most(photoBounds.top);
        } else {
          expect(practiceBounds.top).to.equal(photoBounds.top);
          expect(practiceBounds.right).to.be.at.most(photoBounds.left);
        }
      });
    };

    cy.get(practiceButton, { timeout: 20000 }).should('be.disabled');
    cy.get(practiceButton).find('[role="progressbar"]').should('be.visible');
    cy.then(() => releaseProfile());
    cy.get(practiceButton).should('have.text', 'Marquer comme');
    checkActionLayout();
    cy.get('[data-testid="entrance-location"]')
      .contains('a', 'Ouvrir la carte')
      .should(([mapAction]) => {
        const mapBounds = mapAction.getBoundingClientRect();
        const photoBounds = mapAction.ownerDocument
          .querySelector(photo)
          .getBoundingClientRect();
        expect(mapBounds.height).to.equal(photoBounds.height);
        expect(mapBounds.top).to.equal(photoBounds.top);
      });

    cy.viewport(320, 900);
    cy.get(practiceButton).should('have.text', 'Marquer comme');
    checkActionLayout({ allowWrap: true });
    cy.get(practiceButton).focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    const hasActionColor = color => row => {
      expect(row.css('color')).to.equal(color);
      expect(row.find('svg').css('color')).to.equal(color);
    };
    cy.contains('[role="menuitem"]', 'Marquer comme objectif')
      .should('have.focus')
      .and(hasActionColor('rgb(239, 108, 0)'));
    cy.contains('[role="menuitem"]', 'Marquer comme visitée').should(
      hasActionColor('rgb(46, 125, 50)')
    );
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.wait('@setPractice')
      .its('request.body')
      .should('deep.equal', { status: 'goal' });
    cy.get(practiceButton)
      .should('have.text', 'Objectif')
      .and('have.focus')
      .and('have.css', 'background-color', 'rgb(239, 108, 0)');
    checkTitleStatus('Objectif');
    cy.get(practiceButton).click();
    cy.contains('[role="menuitem"]', 'Marquer comme visitée').click();
    cy.wait('@setPractice')
      .its('request.body')
      .should('deep.equal', { status: 'explored' });
    cy.get(practiceButton)
      .should('have.text', 'Visitée')
      .and('have.class', 'MuiButton-contained')
      .and('have.class', 'MuiButton-colorSuccess');
    checkTitleStatus('Visitée');
    checkActionLayout();
    cy.get(practiceButton)
      .find('[data-testid="entrance-visited-check-icon"]')
      .should('be.visible');
    cy.get(practiceButton).click();
    cy.contains('[role="menuitem"]', 'Repasser en objectif').should(
      hasActionColor('rgb(239, 108, 0)')
    );
    cy.contains('[role="menuitem"]', 'Retirer des entrées visitées')
      .should(row => {
        const color = row.css('color');
        const [red, green, blue] = color.match(/\d+/g).map(Number);
        expect(red).to.be.greaterThan(Math.max(green, blue));
        expect(row.find('svg').css('color')).to.equal(color);
      })
      .click();
    cy.wait('@removePractice');
    cy.get(practiceButton).should('have.text', 'Marquer comme');
    cy.contains('[data-testid="app-snackbar"]', 'retirée')
      .contains('button', 'Annuler')
      .click();
    cy.wait('@setPractice');
    cy.get(practiceButton).should('have.text', 'Visitée');
  });

  it('opens the image form and links a captured photo from the visit overview', () => {
    cy.viewport(1440, 900);
    cy.loginAs({ groups: ['User'] });
    const newDocument = {
      ...entrance.documents[0],
      id: 99,
      title: 'New entrance photo',
      files: []
    };
    let isLinked = false;
    const responses = [
      ['account', { id: 1, nickname: 'TestCaver', language: 'eng' }],
      ['documents/types', { documentTypes: [{ id: 1, name: 'Image' }] }],
      [
        'file-formats',
        { fileFormats: [{ extension: 'jpg', mimeType: 'image/jpeg' }] }
      ],
      ['licenses', { licenses: [{ id: 1, name: 'CC-BY-SA' }] }],
      ['documents/subjects', { subjects: [] }],
      ['documents/identifierTypes', { identifierTypes: [] }]
    ];
    responses.forEach(([path, body]) => {
      cy.intercept({ method: 'GET', pathname: `/api/v1/${path}` }, { body });
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/entrances/1' }, request =>
      request.reply({
        body: {
          ...entrance,
          featuredFile: null,
          documents: isLinked
            ? [...entrance.documents, newDocument]
            : entrance.documents
        }
      })
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/documents' },
      { body: { document: newDocument } }
    ).as('createImage');
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/1/documents/99' },
      request => {
        isLinked = true;
        request.reply({ statusCode: 204 });
      }
    ).as('linkImage');

    visit('/entrances/1');
    cy.get('[data-testid="entrance-location"] .leaflet-container', {
      timeout: 20000
    }).should('have.prop', 'clientHeight', 320);
    const uploadPhoto = '[data-testid="entrance-upload-photo"]';
    cy.get(uploadPhoto).should(
      'have.attr',
      'href',
      '/ui/entity/add/document?entranceId=1&type=Image'
    );
    cy.get('[data-testid="entrance-camera-photo"]').should('not.exist');
    cy.get(uploadPhoto).should(photo => {
      expect(photo).to.have.attr('aria-label', 'Image');
      expect(photo).to.have.text('');
    });

    cy.get(uploadPhoto).click();
    cy.location('search').should('eq', '?entranceId=1&type=Image');
    cy.get('[data-testid="document-type-1"]').should(
      'have.attr',
      'aria-pressed',
      'true'
    );
    cy.get('[data-testid="file-dropzone"]').should('be.visible');
    cy.get('[data-testid="selected-files"]').should('not.exist');

    cy.viewport(390, 900);
    visit('/entrances/1', { camera: true });
    const cameraInput = '[data-testid="entrance-camera-input"]';
    cy.get(cameraInput, { timeout: 20000 })
      .should('have.attr', 'capture', 'environment')
      .then(([input]) => cy.stub(input, 'click').as('openCamera'));
    const cameraButton = '[data-testid="entrance-camera-photo"]';
    cy.get(cameraButton)
      .should(photo => {
        expect(photo).to.have.attr('aria-label', 'Take a photo');
        expect(photo).to.have.text('');
        expect(photo).to.have.css('width', '44px');
      })
      .click();
    cy.get(uploadPhoto).should('not.exist');
    cy.get('@openCamera').should('have.been.calledOnce');
    cy.get(cameraInput).trigger('cancel', { force: true });
    cy.location('pathname').should('eq', '/ui/entrances/1');
    cy.get(cameraButton).click();
    cy.get('@openCamera').should('have.been.calledTwice');
    cy.get(cameraInput).selectFile(
      {
        contents: Cypress.Buffer.from('Not an image'),
        fileName: 'rejected.txt'
      },
      { force: true }
    );
    const rejectedToast = 'The file type is not accepted: rejected.txt.';
    cy.contains('[data-testid="app-snackbar"]', rejectedToast).should(
      'be.visible'
    );
    // The error toast can overlap the camera trigger on narrow viewports.
    cy.contains('[data-testid="app-snackbar"]', rejectedToast, {
      timeout: 10000
    }).should('not.exist');
    cy.location('pathname').should('eq', '/ui/entrances/1');
    cy.get(cameraButton).click();
    cy.get(cameraInput).selectFile('cypress/fixtures/photo-dates/capture.jpg', {
      force: true
    });
    cy.location('search').should('eq', '?entranceId=1&type=Image');
    cy.get('[data-testid="document-type-1"]', { timeout: 20000 }).should(
      'have.attr',
      'aria-pressed',
      'true'
    );
    cy.contains('[role="alert"]', entrance.name).should('be.visible');
    cy.get('[data-testid="selected-file-capture.jpg"]').should('be.visible');
    cy.get('[data-testid="document-publication-date"] input').should(
      'have.value',
      '2012-02-29'
    );
    cy.get('[data-testid="document-author-me"]').should('be.checked');
    cy.get('[data-testid="document-authors"]').should(
      'contain.text',
      'TestCaver'
    );
    cy.get('[data-testid="document-author-other"]').check();
    cy.get('[data-testid="document-authors"]').should(
      'not.contain.text',
      'TestCaver'
    );
    cy.get('[data-testid="document-author-me"]').check();
    cy.get('[data-testid="document-license"] img[alt="CC-BY-SA"]').should(
      'be.visible'
    );
    cy.get('[data-testid="document-title"] input').type(newDocument.title);
    cy.clickDocumentSubmit();
    cy.wait('@createImage')
      .its('request.body')
      .should('include', 'filename="capture.jpg"');
    cy.wait('@linkImage');
    cy.contains(
      '[role="status"]',
      'Your document has been successfully submitted',
      { timeout: 20000 }
    ).should('be.visible');
    cy.contains('button', 'Finish').click();
    cy.location('pathname').should('eq', '/ui/entrances/1');
    // Let any snackbar left by earlier asynchronous work clear before it can
    // overlap the page tabs on this narrow viewport.
    cy.get('[data-testid="app-snackbar"]', { timeout: 10000 }).should(
      'not.exist'
    );
    cy.get('[data-testid="page-tab-documents"]').click();
    cy.contains('a[href="/ui/documents/99"]', newDocument.title, {
      timeout: 20000
    }).should('be.visible');
  });

  it('shows compact image cards, cancels locally, then saves a replacement and removal', () => {
    cy.viewport(1280, 900);
    cy.loginAs();
    let currentEntrance = entrance;
    cy.intercept({ method: 'GET', pathname: '/api/v1/entrances/1' }, request =>
      request.reply({ body: currentEntrance })
    );
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/1' },
      request => {
        const featuredFile =
          files.find(file => file.id === request.body.featuredFile) ?? null;
        currentEntrance = { ...entrance, featuredFile };
        request.reply({ body: currentEntrance });
      }
    ).as('update');
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-toggle"]', { timeout: 20000 })
      .should('have.attr', 'aria-expanded', 'false')
      .click();
    cy.get('[data-testid="featured-image-select"] input[value="11"]').should(
      'be.checked'
    );
    cy.get('[data-testid="featured-image-select"] input[value="10"]').check();
    cy.get('[data-testid="featured-image-toggle"]').should('not.be.visible');
    cy.contains('button', 'Cancel').click();
    cy.get('[data-testid="entrance-featured-image"] img', {
      timeout: 20000
    }).should('have.attr', 'src', files[1].thumbnails.small);
    cy.get('@update.all').should('have.length', 0);
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-toggle"]').click();
    cy.get('[data-testid="featured-image-select"] input[value="10"]').check();
    cy.get('[data-testid="form-action-row"] button[type="submit"]').click();
    cy.wait('@update').its('request.body.featuredFile').should('eq', 10);
    cy.get('[data-testid="entrance-featured-image"] img', {
      timeout: 20000
    }).should('have.attr', 'src', files[0].thumbnails.small);
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-toggle"]').click();
    cy.get('[data-testid="featured-image-select"] input[value=""]').check();
    cy.get('[data-testid="form-action-row"] button[type="submit"]').click();
    cy.wait('@update').its('request.body.featuredFile').should('be.null');
    cy.get('[data-testid="entrance-featured-image"]').should('not.exist');
  });

  it('preserves a usable page when the image cannot load', () => {
    cy.viewport(1280, 900);
    cy.intercept('https://images.example.org/**', { statusCode: 404 });
    visit('/entrances/1');
    cy.wait('@entrance', { requestTimeout: 20000 });
    cy.get('[data-testid="entrance-featured-image"]').should('not.exist');
    cy.get('h1').should('contain.text', entrance.name);
    cy.get('[data-testid="entrance-location"] .leaflet-container').should(
      'be.visible'
    );
    cy.get('[data-testid="entrance-visit"]').should('be.visible');
  });

  it('keeps the edited values when the selected file becomes ineligible', () => {
    cy.viewport(1280, 900);
    cy.loginAs();
    cy.intercept(
      { method: 'PUT', pathname: '/api/v1/entrances/1' },
      {
        statusCode: 400,
        delay: 200,
        body: { message: 'File of id 10 is not validated.' }
      }
    ).as('rejected');
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-toggle"]', { timeout: 20000 }).click();
    cy.get('[data-testid="featured-image-select"] input[value="10"]').check();
    cy.contains('label', 'Altitude')
      .invoke('attr', 'for')
      .then(id => {
        cy.get('input')
          .filter((_index, input) => input.id === id)
          .as('altitude');
        cy.get('@altitude').clear();
        cy.get('@altitude').type('222');
      });
    cy.get('[data-testid="form-action-row"] button[type="submit"]').click();
    cy.wait('@rejected');
    cy.location('pathname').should('include', '/entrances/1/edit');
    cy.contains('[role="alert"]', 'A server error occurred').should(
      'be.visible'
    );
    cy.contains('label', 'Altitude')
      .invoke('attr', 'for')
      .then(id => {
        cy.get('input')
          .filter((_index, input) => input.id === id)
          .should('have.value', '222');
      });
    cy.get('[data-testid="featured-image-toggle"]').click();
    cy.get('[data-testid="featured-image-select"] input[value="10"]').should(
      'be.checked'
    );
  });

  it('keeps an entrance without images compact and explains the empty selector', () => {
    cy.loginAs();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1' },
      { body: { ...entrance, documents: [], featuredFile: null } }
    );
    visit('/entrances/1');
    cy.get('h1', { timeout: 20000 }).should('contain.text', entrance.name);
    cy.get('[data-testid="entrance-featured-image"]').should('not.exist');
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-select"]', { timeout: 20000 }).should(
      'contain.text',
      'Link a document containing an image'
    );
    cy.get('[data-testid="featured-image-toggle"]').should('not.exist');
    cy.get('[data-testid="featured-image-options"]').should('not.exist');
  });

  it('keeps keyboard focus when clearing an unavailable image with no candidates', () => {
    cy.viewport(1280, 900);
    cy.loginAs();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1' },
      { body: { ...entrance, documents: [] } }
    );
    visit('/entrances/1/edit');
    cy.get('[data-testid="featured-image-toggle"]', { timeout: 20000 })
      .should('be.visible')
      .and(toggle => {
        const description = toggle[0]
          .getAttribute('aria-describedby')
          .split(' ')
          .map(id => toggle[0].ownerDocument.getElementById(id).textContent)
          .join(' ');
        expect(description).to.include(
          'The saved featured image is no longer available.'
        );
      })
      .click();
    cy.get('[data-testid="featured-image-select"] input[value=""]')
      .should('be.focused')
      .and('not.be.checked')
      .check();
    cy.get('[data-testid="featured-image-options"]').should('be.visible');
    cy.focused().should('have.value', '');
    cy.contains('button', 'Close').click();
    cy.get('[data-testid="featured-image-options"]').should('not.exist');
    cy.focused()
      .should('have.attr', 'tabindex', '-1')
      .and('contain.text', 'Link a document containing an image');
  });

  it('only requests the clicked marker image, reuses it, then loads complete detail on navigation', () => {
    cy.viewport(390, 844);
    visitMap();
    cy.get('@entrance.all').should('have.length', 0);
    cy.get('@featuredImage.all').should('have.length', 0);
    clickEntranceMarker();
    cy.wait('@featuredImage');
    cy.get('[data-testid="entrance-popup-photo"] img', {
      timeout: 10000
    }).should('have.attr', 'src', files[1].thumbnails.small);
    cy.get('@entrance.all').should('have.length', 0);
    cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
    clickEntranceMarker();
    cy.get('[data-testid="entrance-popup-photo"] img').should('be.visible');
    cy.get('@featuredImage.all').should('have.length', 1);
    cy.get('@entrance.all').should('have.length', 0);
    cy.get('[data-testid="entrance-popup-photo"]').click();
    cy.wait('@entrance', { requestTimeout: 20000 });
    cy.get('h1').should('contain.text', entrance.name);
    cy.get('@entrance.all').should('have.length', 1);
  });

  it('reuses fresh detail when opening the map after the entrance page', () => {
    cy.viewport(1280, 900);
    mockMap();
    visit('/entrances/1');
    cy.wait('@entrance', { requestTimeout: 20000 });
    cy.window().then(win => {
      win.localStorage.setItem(
        'grottocenter_map_position',
        JSON.stringify({ lat: 45.5, lng: 5.5, zoom: 16 })
      );
    });
    cy.get('a[href="/ui/map"]').first().click();
    cy.wait('@markers', { requestTimeout: 20000 });
    clickEntranceMarker();
    cy.get('[data-testid="entrance-popup-photo"] img').should('be.visible');
    cy.get('@featuredImage.all').should('have.length', 0);
    cy.get('@entrance.all').should('have.length', 1);
  });

  it('keeps the text popup usable when the lightweight request fails', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
      { statusCode: 404, body: { message: 'Entrance not found' } }
    ).as('featuredImage');
    visitMap();
    clickEntranceMarker();
    cy.wait('@featuredImage');
    cy.get('[data-testid="entrance-popup"] a').should(
      'contain.text',
      entrance.name
    );
    cy.get('[data-testid="entrance-popup-photo"]').should('not.exist');
    cy.get('@entrance.all').should('have.length', 0);
  });

  it('keeps a popup closed when its delayed lightweight response arrives', () => {
    let releaseImage;
    const imageReady = new Cypress.Promise(resolve => {
      releaseImage = resolve;
    });
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
      request => imageReady.then(() => request.reply({ body: featuredImage }))
    ).as('featuredImage');
    visitMap();
    clickEntranceMarker();
    // The preparing popup is hidden; a tap elsewhere still cancels it.
    cy.get('.leaflet-container').click(10, 300, { scrollBehavior: false });
    cy.then(() => releaseImage());
    cy.wait('@featuredImage');
    cy.get('[data-testid="entrance-popup"]').should('not.exist');
    cy.get('@thumbnail.all').should('have.length', 0);
    cy.get('@entrance.all').should('have.length', 0);
  });

  it('keeps nearby entrance popups visible and closable in the creation form', () => {
    cy.viewport(1280, 900);
    mockMap();
    cy.loginAs();
    visit('/entity/add/entrance');
    cy.get('[data-testid="entrance-precision"]', { timeout: 20000 }).should(
      'be.visible'
    );
    formCoordinate('Latitude').clear().type('45.5').blur();
    formCoordinate('Longitude').clear().type('5.5').blur();
    cy.wait('@markers', { requestTimeout: 20000 });
    cy.get('.leaflet-container').scrollIntoView({
      offset: { top: -100, left: 0 }
    });
    cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
    nextPaint();
    cy.get('.leaflet-container').then(([container]) => {
      const bounds = container.getBoundingClientRect();
      cy.get('.leaflet-overlay-pane canvas').trigger('click', {
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
        scrollBehavior: false
      });
    });
    cy.get('[data-testid="entrance-popup"]')
      .should('be.visible')
      .and('contain.text', entrance.name)
      .closest('.leaflet-popup')
      .should('not.have.attr', 'aria-busy');
    cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
    cy.get('[data-testid="entrance-popup"]').should('not.exist');
    cy.get('@featuredImage.all').should('have.length', 0);
  });

  it('keeps entrance search popups visible in the form map without an image manager', () => {
    cy.viewport(1280, 900);
    cy.intercept('https://nominatim.openstreetmap.org/**', { body: [] });
    cy.intercept(
      { method: 'POST', pathname: '/api/v1/advanced-search' },
      request =>
        request.reply({
          body: {
            results: request.body.entity === 'entrances' ? [entrance] : []
          }
        })
    );
    cy.loginAs();
    visit('/entrances/1/edit');
    cy.get('.leaflet-container', { timeout: 20000 }).scrollIntoView({
      offset: { top: -100, left: 0 }
    });
    cy.get('.leaflet-container')
      .find('input[role="combobox"]')
      .type('Featured');
    cy.contains('[role="option"]', entrance.name).click();
    cy.get('[data-testid="entrance-popup"]')
      .should('be.visible')
      .and('contain.text', entrance.name)
      .closest('.leaflet-popup')
      .should('not.have.attr', 'aria-busy');
    cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
    cy.get('[data-testid="entrance-popup"]').should('not.exist');
    cy.get('@featuredImage.all').should('have.length', 0);
  });

  [1280, 390].forEach(width => {
    it(`keeps the user's map position when a late photo arrives at width ${width}`, () => {
      cy.viewport(width, width === 390 ? 844 : 900);
      let releaseImage;
      const imageReady = new Cypress.Promise(resolve => {
        releaseImage = resolve;
      });
      cy.intercept('https://images.example.org/thumbnails/**', request =>
        imageReady.then(() =>
          request.reply({
            headers: { 'content-type': 'image/svg+xml' },
            body: imageBody
          })
        )
      );
      mockMap();
      visit('/map/45.4972,5.5,16');
      cy.wait('@markers', { requestTimeout: 20000 });
      cy.window().then(win => {
        cy.spy(win.L.Popup.prototype, 'openOn').as('popupOpen');
        cy.spy(win.L.Map.prototype, 'panBy').as('popupPan');
      });
      clickEntranceMarker();
      cy.get('[data-testid="entrance-popup"]')
        .should('be.visible')
        .closest('.leaflet-popup')
        .should('not.have.attr', 'aria-busy');
      cy.get('[data-testid="entrance-popup-photo"]').should('not.be.visible');
      cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
      let map;
      let center;
      cy.get('@popupOpen').then(spy => {
        [map] = spy.lastCall.args;
        // Move the popup toward the top edge so the photo would need autopan.
        map.panBy([0, 100], { animate: false });
        center = map.getCenter();
      });
      cy.get('@popupPan').invoke('resetHistory');
      cy.then(() => releaseImage());
      // Respect the chosen view even when the enlarged popup is clipped.
      cy.get('[data-testid="entrance-popup-photo"]').should(
        'not.have.attr',
        'hidden'
      );
      cy.get('[data-testid="entrance-popup-photo"] img').should(image =>
        expect(image[0].naturalWidth).to.be.greaterThan(0)
      );
      nextPaint();
      cy.get('@popupPan').should('not.have.been.called');
      cy.then(() => expect(map.getCenter().equals(center)).to.equal(true));
    });

    it(`shows text at the deadline and adds a slow photo with one later pan at width ${width}`, () => {
      cy.viewport(width, width === 390 ? 844 : 900);
      // The combined request latency exceeds the text deadline. This isolates
      // late-loading behaviour; it is not a complete Slow 4G throughput profile.
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
        { delay: 900, body: featuredImage }
      );
      cy.intercept('https://images.example.org/thumbnails/**', {
        delay: 2400,
        headers: { 'content-type': 'image/svg+xml' },
        body: imageBody
      });
      mockMap();
      visit('/map/45.4972,5.5,16');
      cy.wait('@markers', { requestTimeout: 20000 });
      cy.window().then(win =>
        cy.spy(win.L.Map.prototype, 'panBy').as('popupPan')
      );
      clickEntranceMarker();
      cy.get('[data-testid="entrance-popup"]')
        .should('be.visible')
        .closest('.leaflet-popup')
        .should('not.have.attr', 'aria-busy');
      cy.get('[data-testid="entrance-popup-photo"]').should('not.be.visible');
      cy.get('[data-testid="entrance-popup"] .map-popup-photo').should(
        'not.exist'
      );
      cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
      let textPanCount;
      cy.get('@popupPan').then(pan => {
        textPanCount = pan.callCount;
        expect(textPanCount).to.be.at.most(1);
      });
      expectPopupLayout(width === 390 ? 'top' : 'side');
      cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
      cy.get('@popupPan').should(pan => {
        expect(pan.callCount).to.equal(textPanCount + 1);
      });
    });
  });

  [1280, 390].forEach(width => {
    it(`reveals only the final popup layout with one pan, including a cached reopening at width ${width}`, () => {
      cy.viewport(width, width === 390 ? 844 : 900);
      let releaseMetadata;
      const metadataReady = new Cypress.Promise(resolve => {
        releaseMetadata = resolve;
      });
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
        request =>
          metadataReady.then(() => request.reply({ body: featuredImage }))
      );
      let releaseImage;
      const imageReady = new Cypress.Promise(resolve => {
        releaseImage = resolve;
      });
      cy.intercept('https://images.example.org/thumbnails/**', request =>
        imageReady.then(() =>
          request.reply({
            headers: { 'content-type': 'image/svg+xml' },
            body: imageBody
          })
        )
      );
      mockMap();
      // Place the entrance near the top, where the completed popup needs a pan.
      visit('/map/45.4972,5.5,16');
      cy.wait('@markers', { requestTimeout: 20000 });
      cy.window().then(win =>
        cy.spy(win.L.Map.prototype, 'panBy').as('popupPan')
      );
      const observation = recordVisiblePopupLayouts();
      clickEntranceMarker();
      cy.get('[data-testid="entrance-popup"]')
        .closest('.leaflet-popup')
        .should('have.attr', 'aria-busy', 'true')
        .and('have.css', 'visibility', 'hidden');
      cy.get('@popupPan').should('not.have.been.called');
      cy.then(() => releaseMetadata());
      cy.get('[data-testid="entrance-popup-photo"] img').should('exist');
      cy.get('@popupPan').should('not.have.been.called');
      cy.then(() => releaseImage());
      expectPopupLayout(width === 390 ? 'top' : 'side');
      cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
      nextPaint();
      cy.then(() => {
        observation.stop();
        expect(observation.frames.length).to.be.greaterThan(0);
        expect(observation.frames[0].hasLoadedImage).to.equal(true);
        observation.frames.forEach(frame =>
          expect(frame).to.deep.equal(observation.frames[0])
        );
      });
      cy.get('@popupPan').should('have.been.calledOnce');

      cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
      cy.get('[data-testid="entrance-popup"]').should('not.exist');
      cy.get('@popupPan').invoke('resetHistory');
      const cachedObservation = recordVisiblePopupLayouts();
      clickEntranceMarker();
      expectPopupLayout(width === 390 ? 'top' : 'side');
      cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
      nextPaint();
      cy.then(() => {
        cachedObservation.stop();
        expect(cachedObservation.frames.length).to.be.greaterThan(0);
        cachedObservation.frames.forEach(frame =>
          expect(frame).to.deep.equal(observation.frames[0])
        );
      });
      cy.get('@popupPan').its('callCount').should('be.at.most', 1);
    });
  });

  [
    { width: 1280, height: 900, portraitLayout: 'side' },
    { width: 480, height: 844, portraitLayout: 'side' },
    { width: 390, height: 844, portraitLayout: 'top' },
    { width: 320, height: 568, portraitLayout: 'top' },
    { width: 844, height: 390, portraitLayout: 'side' }
  ].forEach(({ width, height, portraitLayout }) => {
    ['portrait', 'landscape'].forEach(orientation => {
      it(`fits a ${orientation} photo and its popup after tapping at ${width} × ${height}`, () => {
        cy.viewport(width, height);
        const isPortrait = orientation === 'portrait';
        cy.intercept('https://images.example.org/thumbnails/**', {
          delay: 300,
          headers: { 'content-type': 'image/svg+xml' },
          body: isPortrait
            ? imageBody
            : imageBody.replaceAll(
                'width="320" height="640"',
                'width="640" height="320"'
              )
        });
        visitMap();
        clickEntranceMarker();
        cy.get('[data-testid="entrance-popup-photo"] img', {
          timeout: 10000
        }).should(image => expect(image[0].naturalWidth).to.be.greaterThan(0));
        expectPopupLayout(isPortrait ? portraitLayout : 'top');
        cy.get('[data-testid="entrance-popup-photo"]').should(
          'have.attr',
          'href',
          '/ui/entrances/1'
        );
        cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
        cy.get('[data-testid="entrance-popup"]').should('not.exist');
      });
    });
  });

  it('fills the popup width with a standard landscape frame and shrinks it on a short map', () => {
    cy.viewport(390, 844);
    cy.intercept('https://images.example.org/thumbnails/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody.replaceAll(
        'width="320" height="640"',
        'width="600" height="400"'
      )
    });
    visitMap();
    clickEntranceMarker();
    expectPopupLayout('top', 4 / 3);
    cy.get('[data-testid="entrance-popup-photo"] img').should(([img]) => {
      expect(img.getBoundingClientRect().width).to.be.closeTo(
        img.closest('[data-testid="entrance-popup"]').getBoundingClientRect()
          .width,
        1
      );
    });
    cy.get('.leaflet-map-pane').should('not.have.class', 'leaflet-pan-anim');
    cy.get('[data-testid="entrance-popup"]').should(([content]) => {
      const map = content.closest('.leaflet-container');
      const leftControls = map.querySelector('.leaflet-top.leaflet-left');
      const rightControls = map.querySelector('.leaflet-top.leaflet-right');
      const search = map.querySelector('input[role="combobox"]');
      const popup = content.closest('.leaflet-popup').getBoundingClientRect();
      expect(popup.left).to.be.at.least(
        leftControls.getBoundingClientRect().right - 1
      );
      expect(popup.right).to.be.at.most(
        rightControls.getBoundingClientRect().left + 1
      );
      expect(popup.top).to.be.at.least(search.getBoundingClientRect().bottom);
    });
    cy.viewport(844, 390);
    expectPopupLayout('top', 4 / 3);
    cy.get('[data-testid="entrance-popup-photo"] img').should(([img]) => {
      expect(img.getBoundingClientRect().width).to.be.lessThan(
        img.closest('[data-testid="entrance-popup"]').getBoundingClientRect()
          .width
      );
    });
  });

  it('adapts an open cropped portrait popup when the map becomes narrower', () => {
    cy.viewport(1280, 900);
    cy.intercept('https://images.example.org/thumbnails/**', {
      headers: { 'content-type': 'image/svg+xml' },
      body: imageBody.replaceAll(
        'width="320" height="640"',
        'width="512" height="640"'
      )
    });
    visitMap();
    clickEntranceMarker();
    expectPopupLayout('side', 3 / 4);
    cy.viewport(320, 568);
    expectPopupLayout('top', 3 / 4);
    cy.viewport(480, 844);
    expectPopupLayout('side', 3 / 4);
    cy.get('@featuredImage.all').should('have.length', 1);
    cy.get('@entrance.all').should('have.length', 0);
  });

  [1280, 320].forEach(width => {
    it(`keeps a popup without an image readable at width ${width}`, () => {
      cy.viewport(width, 700);
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/entrances/1/featured-image' },
        { body: { ...featuredImage, featuredFile: null } }
      ).as('featuredImage');
      visitMap();
      clickEntranceMarker();
      cy.wait('@featuredImage');
      cy.get('[data-testid="entrance-popup-photo"]').should('not.exist');
      cy.get('[data-testid="entrance-popup"]').should(popup => {
        expect(popup.width()).to.be.within(200, 260);
        expect(popup[0].scrollWidth).to.be.at.most(popup[0].clientWidth);
      });
      cy.get('[data-testid="entrance-popup"] a').should(
        'contain.text',
        entrance.name
      );
      cy.get('[aria-label="Close popup"]').click({ scrollBehavior: false });
      cy.get('[data-testid="entrance-popup"]').should('not.exist');
    });
  });
});
