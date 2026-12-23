describe('Topographies on the entrance documents tab', () => {
  const viewer = '[data-topography-viewer]';
  const selector = `${viewer} button[aria-haspopup="menu"]`;
  const option = '[role="menuitemradio"]';

  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          documents: [],
          caveDocuments: [
            {
              id: 91,
              title: 'Survey with plan and profile on one sheet',
              type: 'Topographic Drawing',
              files: [
                {
                  id: 92,
                  fileName: 'Survey.svg',
                  completePath: '/images/caves/survey.svg'
                }
              ]
            }
          ],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
  });

  it('previews an SVG without thumbnails and restores its zoom on mobile', () => {
    cy.intercept('GET', '/images/caves/survey.svg', {
      headers: { 'content-type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><path d="M10 40L150 150L750 360" fill="none" stroke="black" stroke-width="8"/><circle cx="400" cy="200" r="20" fill="red"/></svg>'
    });
    cy.viewport(390, 844);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.contains('#documents', 'Linked to the cave').should('not.exist');
    cy.get('#documents button[aria-label^="Download"]').should('not.exist');
    cy.get('#documents img[alt="Survey.svg"]')
      .should('be.visible')
      .and(([image]) => expect(image.naturalWidth).to.be.greaterThan(0))
      .click();
    const drawing =
      '[data-testid="topography-map"] canvas[aria-label="Survey.svg"]';
    const detail = '[data-testid="topography-map"] canvas[aria-hidden="true"]';
    cy.get(drawing).should('be.visible');
    cy.get('[data-testid="topography-map"] .leaflet-control-rotate').should(
      'not.exist'
    );
    cy.get('[data-topography-viewer]')
      .should('be.visible')
      .find('[role="combobox"], [aria-haspopup="menu"]')
      .should('not.exist');
    cy.get('[data-testid="topography-toolbar"] a').should(
      'have.attr',
      'href',
      '/ui/documents/91'
    );
    cy.get(drawing)
      .then(([canvas]) => canvas.getBoundingClientRect().width)
      .then(initialWidth => {
        cy.get('button[aria-label="Zoom in"]').click();
        const checkZoom = () =>
          cy
            .get(drawing)
            .should(([canvas]) =>
              expect(canvas.getBoundingClientRect().width).to.be.greaterThan(
                initialWidth
              )
            );
        checkZoom();
        cy.get(detail)
          .should('be.visible')
          .and(([canvas]) => {
            const { width, height } = canvas;
            const { devicePixelRatio } = canvas.ownerDocument.defaultView;
            expect(width).to.be.closeTo(390 * devicePixelRatio, 1);
            const pixel = canvas
              .getContext('2d')
              .getImageData(width / 2, height / 2, 1, 1);
            expect(Array.from(pixel.data)).to.deep.equal([255, 0, 0, 255]);
          });
        cy.get('[data-topography-viewer] button[aria-label="Close"]').click();
        cy.get('#documents button[aria-label="Survey.svg"]').click();
        checkZoom();
        cy.get(detail).should('be.visible');
        cy.get('[data-testid="topography-minimap"]').click('right');
        cy.get('button[aria-label="Fit drawing"]').click();
        cy.get('[data-testid="topography-minimap"]').should('not.exist');
        cy.get(drawing).should(([canvas]) =>
          expect(canvas.getBoundingClientRect().width).to.be.closeTo(
            initialWidth,
            1
          )
        );
        cy.get(detail).should('not.be.visible');
      });
    cy.get('[data-topography-viewer] button[aria-label="Download"]').should(
      'be.enabled'
    );
  });

  it('pairs single drawings on wide screens and keeps a separate view per sheet', () => {
    cy.viewport(1366, 768);
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          documents: Array.from({ length: 5 }, (_, index) => ({
            id: index + 1,
            type: 'Topographic Drawing',
            title: `Survey ${index + 1}`,
            description:
              index === 0
                ? 'Plan and profile of the lower passage.'
                : undefined,
            files: [
              {
                id: index + 10,
                fileName: `Sheet ${index + 1}.jpg`,
                completePath: '/images/caves/topo.jpg',
                thumbnails: { medium: '/images/caves/topo.jpg' }
              }
            ]
          })),
          caveDocuments: [],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('#documents button[aria-label^="Sheet"]:visible')
      .should('have.length', 4)
      .should(buttons =>
        expect(buttons[0].getBoundingClientRect().top).to.equal(
          buttons[1].getBoundingClientRect().top
        )
      );
    cy.contains(
      '#documents button',
      'View all 5 topographies'
    ).scrollIntoView();
    cy.contains('#documents button', 'View all 5 topographies').should(
      'be.visible'
    );
    cy.get('#documents button[aria-label="Sheet 2.jpg"]').click();
    const drawing = '[data-testid="topography-map"] .leaflet-image-layer';
    cy.get(viewer).find('[role="combobox"]').should('not.exist');
    cy.get(selector).should('have.text', '2/5 · Survey 2');
    cy.get(drawing).should(image => {
      const doc = image[0].ownerDocument;
      const header = doc.querySelector('[data-testid="topography-toolbar"]');
      const zoom = doc.querySelector('[data-testid="topography-zoom-in"]');
      const bounds = image[0].getBoundingClientRect();
      expect(bounds.top).to.be.greaterThan(
        header.getBoundingClientRect().bottom
      );
      expect(bounds.bottom).to.be.lessThan(zoom.getBoundingClientRect().top);
    });
    cy.get(drawing)
      .invoke('width')
      .then(width => {
        cy.get('[data-testid="topography-map"]').trigger('wheel', {
          eventConstructor: 'WheelEvent',
          deltaY: -120
        });
        cy.get(drawing).should(image =>
          expect(image.width()).to.be.greaterThan(width)
        );
        cy.get(selector).click();
        cy.get(option).should('have.length', 5);
        cy.contains('[role="menu"] a', 'Survey 2')
          .should('have.attr', 'href', '/ui/documents/2')
          .next(option)
          .should('have.attr', 'aria-checked', 'true')
          .and('contain.text', 'Sheet 2.jpg');
        cy.contains(option, 'Sheet 5.jpg').click();
        cy.get(selector).should('have.text', '5/5 · Survey 5');
        cy.get(drawing).should(image =>
          expect(image.width()).to.be.closeTo(width, 1)
        );
        cy.get(selector).click();
        cy.contains(option, 'Sheet 2.jpg').click();
        cy.get(drawing).should(image =>
          expect(image.width()).to.be.greaterThan(width)
        );
      });
    cy.get('[data-topography-viewer] button[aria-label="Close"]').click();
    cy.viewport(390, 700);
    cy.contains('#documents button', 'View all 5 topographies').focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.text', 'Survey 3');
    cy.press(Cypress.Keyboard.Keys.TAB);
    cy.focused().should('have.attr', 'aria-label', 'Sheet 3.jpg');
    cy.get('#documents button[aria-label^="Sheet"]:visible').should(
      'have.length',
      5
    );
    cy.contains('#documents button', 'Show less').focus();
    cy.press(Cypress.Keyboard.Keys.SPACE);
    cy.focused().should('have.attr', 'aria-expanded', 'false');
    cy.get('#documents button[aria-label^="Sheet"]:visible').should(
      'have.length',
      2
    );
  });

  it('limits a single survey to two sheets on desktop and one on mobile', () => {
    const sheets = '#documents button[aria-label^="Plan"]:visible';
    const badge = '[data-testid="topography-thumbnail-badge"]';
    cy.intercept('GET', '**/api/v1/entrances/42', {
      body: {
        id: 42,
        name: 'Test entrance',
        documents: [
          {
            id: 91,
            title: 'Survey',
            type: 'Topographic Drawing',
            files: [
              ...[1, 2, 3].map(id => ({
                id,
                fileName: `Plan ${id}.jpg`,
                completePath: `/images/caves/topo.jpg?sheet=${id}`,
                thumbnails: { medium: '/images/caves/topo.jpg' }
              })),
              { id: 4, fileName: 'notes.pdf', completePath: '/notes.pdf' }
            ]
          }
        ],
        massifs: [],
        locations: [],
        descriptions: [],
        riggings: [],
        histories: [],
        comments: []
      }
    });
    cy.viewport(1366, 768);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get(sheets).should('have.length', 2);
    cy.get(sheets).first().find(badge).should('not.exist');
    cy.get(sheets).last().find(badge).should('have.text', '4 sheets');
    cy.get(sheets).last().click();
    cy.get(selector).should('have.text', '2/4 · Survey');
    cy.get(`${viewer} button[aria-label="Close"]`).click();
    cy.viewport(390, 844);
    cy.get(sheets)
      .should('have.length', 1)
      .find(badge)
      .should('have.text', '4 sheets');
    cy.get('#documents a[href="/notes.pdf"]').should('not.be.visible');
  });

  it('loads survey PDFs on demand and keeps a separate view per page', () => {
    cy.viewport(320, 720);
    cy.intercept('GET', '**/api/v1/entrances/42', {
      body: {
        id: 42,
        name: 'Test entrance',
        documents: [
          {
            id: 91,
            type: 'Topographic Drawing',
            title: 'Survey',
            files: [
              { id: 1, fileName: 'survey.pdf', completePath: '/survey.pdf' },
              {
                id: 2,
                fileName: 'plan.jpg',
                completePath: '/images/caves/topo.jpg'
              }
            ],
            identifierType: 'url',
            identifier: 'https://example.org/missing.pdf'
          }
        ],
        massifs: [],
        locations: [],
        descriptions: [],
        riggings: [],
        histories: [],
        comments: []
      }
    });
    cy.intercept('/survey.pdf', {
      fixture: 'article-pages.pdf,null',
      headers: { 'content-type': 'application/pdf' }
    }).as('survey');
    cy.intercept('https://example.org/missing.pdf', {
      statusCode: 404,
      body: ''
    });
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    const page = number =>
      `[data-testid="topography-map"][aria-busy="false"] canvas[aria-label="survey.pdf · Page ${number} of 3"]`;
    const next = `${viewer} button[aria-label="Next page"]`;
    const previous = `${viewer} button[aria-label="Previous page"]`;
    const zoom = '[data-testid="topography-zoom-in"]';
    const minimap = '[data-testid="topography-minimap"]';
    cy.contains('#documents a', 'survey.pdf')
      .should('be.visible')
      .and('have.attr', 'aria-haspopup', 'dialog');
    cy.get('#documents button[aria-label^="Download"]').should('not.exist');
    cy.get('#documents [data-testid="topography-thumbnail-badge"]').should(
      'have.text',
      '3 sheets'
    );
    cy.get('@survey.all').should('have.length', 0);
    cy.contains('#documents a', 'survey.pdf').focus();
    cy.press(Cypress.Keyboard.Keys.ENTER);
    cy.wait('@survey');
    cy.get(page(1), { timeout: 30000 }).should('be.visible');
    cy.get(previous).should('be.disabled');
    cy.get(selector).should('have.text', '1/3 · Survey');
    cy.get(next).click();
    cy.get(page(2)).should('be.visible');
    cy.get(zoom).click();
    cy.get(minimap).should('be.visible');
    cy.get('[data-testid="topography-map"] canvas[aria-hidden="true"]').should(
      'be.visible'
    );
    cy.get(next).click();
    cy.get(page(3)).should('be.visible');
    cy.get(next).should('be.disabled');
    cy.get(minimap).should('not.exist');
    cy.get(previous).click();
    cy.get(page(2)).should('be.visible');
    cy.get(minimap).should('be.visible');
    cy.get(selector).click();
    cy.contains(option, 'plan.jpg').click();
    cy.get(next).should('not.exist');
    cy.get(selector).click();
    cy.contains(option, 'survey.pdf').click();
    cy.get(page(2)).should('be.visible');
    cy.get(minimap).should('be.visible');
    cy.get(selector).click();
    cy.contains(option, 'missing.pdf').click();
    cy.contains(viewer, 'PDF preview unavailable.').should('be.visible');
    cy.contains(`${viewer} a`, 'Open PDF').should(
      'have.attr',
      'href',
      'https://example.org/missing.pdf'
    );
    cy.get(`${viewer} button[aria-label="Close"]`).click();
    cy.contains('#documents a', 'survey.pdf').should('have.focus');
  });

  it('switches across documents by filename, including hidden sheets on mobile', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          documents: [
            {
              id: 91,
              title: 'Survey',
              datePublication: '2021',
              description: 'Lower level',
              type: 'Topographic Drawing',
              files: ['topo', 'gours'].map((name, index) => ({
                id: index + 1,
                fileName: `Survey - ${name}.jpg`,
                completePath: `/images/caves/${name}.jpg`,
                thumbnails: { medium: `/images/caves/${name}.jpg` }
              }))
            },
            {
              id: 93,
              title: 'Earlier survey',
              datePublication: '1990',
              type: 'Topographic Drawing',
              files: [
                { id: 3, fileName: 'earlier.pdf', completePath: '/earlier.pdf' }
              ]
            },
            {
              id: 94,
              title: 'Historical survey',
              datePublication: '1965',
              type: 'Topographic Drawing',
              files: [
                {
                  id: 4,
                  fileName: 'Original survey.png',
                  completePath: '/images/caves/topo.jpg'
                }
              ]
            }
          ],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
    cy.viewport(320, 720);
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.contains('#documents', 'Lower level').should('be.visible');
    cy.contains('#documents a', 'earlier.pdf').should('be.visible');
    cy.get('#documents button[aria-label="Survey - gours.jpg"]').should(
      'not.be.visible'
    );
    cy.get('#documents [data-testid="topography-thumbnail-badge"]').should(
      'have.text',
      '2 sheets'
    );
    cy.get('#documents button[aria-label="Survey - topo.jpg"]').click();
    const checkToolbar = () => {
      cy.get('[data-testid="topography-toolbar"]').should(([toolbar]) => {
        const [menu, download, close] = Array.from(
          toolbar.querySelectorAll('button'),
          button => button.getBoundingClientRect()
        );
        expect(menu.right).to.be.lessThan(download.left);
        expect(menu.height).to.be.at.least(44);
        expect(close.right).to.be.at.most(
          toolbar.getBoundingClientRect().right
        );
        expect(menu.top + menu.height / 2).to.be.closeTo(
          close.top + close.height / 2,
          1
        );
      });
    };
    cy.get(viewer).should('not.contain.text', 'Lower level');
    checkToolbar();
    cy.get(selector).should('have.text', '1/4 · Survey').click();
    cy.get(option).should('have.length', 4);
    cy.contains(option, 'Survey - topo.jpg').should(
      'have.attr',
      'aria-checked',
      'true'
    );
    cy.contains(option, 'Survey - gours.jpg').should(
      'have.attr',
      'aria-label',
      'Survey · Survey - gours.jpg'
    );
    cy.contains(option, 'Survey - gours.jpg').click();
    cy.get(
      '[data-testid="topography-map"] img[alt="Survey - gours.jpg"]'
    ).should('be.visible');
    cy.get(selector).should('have.text', '2/4 · Survey').click();
    cy.contains(option, 'Original survey.png').click();
    cy.get(selector).should('have.text', '4/4 · Historical survey');
    checkToolbar();
    cy.viewport(844, 390);
    checkToolbar();
    cy.get(
      '[data-testid="topography-map"] img[alt="Original survey.png"]'
    ).should(([image]) => {
      const bounds = image.getBoundingClientRect();
      const header = image.ownerDocument.querySelector(
        '[data-testid="topography-toolbar"]'
      );
      expect(bounds.top).to.be.greaterThan(
        header.getBoundingClientRect().bottom
      );
      expect(bounds.height).to.be.greaterThan(220);
    });
    cy.get(selector).click();
    cy.contains('[role="menu"] a', 'Historical survey')
      .should('have.attr', 'href')
      .and('include', '/documents/94');
    cy.contains(option, 'Survey - topo.jpg').click();
    cy.get(
      '[data-testid="topography-map"] img[alt="Survey - topo.jpg"]'
    ).should('be.visible');
  });
});
