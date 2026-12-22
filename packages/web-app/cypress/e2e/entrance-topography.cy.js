const association = { type: 'network', id: 9, name: 'Network' };
describe('Topographies on the entrance documents tab', () => {
  const viewer = '[data-topography-viewer]';
  const pointsButton = '[data-testid="drawing-points"]';
  const layersButton = '[data-testid="topography-layers"]';
  const fit = '[data-testid="topography-fit"]';
  const selector = `${viewer} button[aria-haspopup="menu"]`;
  const option = '[role="menuitemradio"]';

  const mockEntrance = pointCount =>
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
                  pointCount,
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

  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    mockEntrance();
    cy.intercept({ method: 'GET', pathname: '/api/v1/points/*/documents' }).as(
      'documentRequests'
    );
  });

  describe('Mobile point placement', () => {
    const map = '[data-testid="topography-map"]';
    const panel = '[data-testid="drawing-point-panel"]';
    const crosshair = '[data-testid="drawing-crosshair"]';
    const point = { pointId: 1, label: 'Siphon', u: 0.5, v: 0.56 };
    const otherPoint = { ...point, pointId: 2, label: 'Gallery', v: 0.3 };
    const actions = `${panel} button[aria-label="actions"]`;
    const mockSurveyPoints = points =>
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/files/92/points' },
        {
          body: {
            fileId: 92,
            associations: [association],
            pageNumber: 1,
            points
          }
        }
      );
    const openSurvey = (points = []) => {
      cy.intercept('GET', '/images/caves/survey.svg', {
        headers: { 'content-type': 'image/svg+xml' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="800"/>'
      });
      mockSurveyPoints(points);
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('#documents img[alt="Survey.svg"]').click();
      cy.get(pointsButton).should('be.visible');
    };
    const openTwoPointSurvey = () => {
      const points = [point, otherPoint];
      points.forEach(({ pointId, label }) => {
        cy.intercept('GET', `/api/v1/points/${pointId}`, {
          body: {
            id: pointId,
            label,
            underground: true,
            association,
            documents: []
          }
        });
      });
      openSurvey(points);
    };

    beforeEach(() => {
      cy.viewport(390, 844);
      cy.loginAs();
    });

    it('toggles overlays from the toolbar without opening or closing the panel', () => {
      const pin = `${map} [aria-label="Siphon"]`;
      const markers = `${map} [data-testid="point-map-marker"]`;
      openTwoPointSurvey();
      cy.get(markers).should('have.length', 2);
      cy.get(layersButton).should('have.attr', 'aria-label', 'Hide overlays');
      cy.get(layersButton).click();
      cy.get(markers).should('not.exist');
      cy.get(map).should('be.visible');
      cy.get(panel).should('not.exist');
      cy.get(pointsButton).should('have.text', '2');
      cy.get(layersButton).should('have.attr', 'aria-label', 'Show overlays');
      cy.get(layersButton).click();
      cy.get(markers).should('have.length', 2);
      cy.get(pointsButton).click();
      cy.get(layersButton).click();
      cy.get(pin).should('not.exist');
      cy.contains(`${panel} [role="button"]`, point.label).click();
      cy.get(pin).should('be.visible');
      cy.get(layersButton).should('have.attr', 'aria-label', 'Hide overlays');
    });

    it('keeps the toolbar on one line on narrow phones', () => {
      cy.viewport(320, 700);
      openSurvey(
        Array.from({ length: 10 }, (_, i) => ({
          ...point,
          pointId: i + 1,
          label: `Station ${i + 1}`
        }))
      );
      cy.get(pointsButton).should('have.text', '10');
      cy.get(layersButton).should(([toggle]) => {
        const toolbar = toggle.parentElement;
        const rect = toolbar.getBoundingClientRect();
        expect(rect.left).to.be.at.least(0);
        expect(rect.right).to.be.at.most(320);
        expect(toolbar.scrollWidth).to.equal(toolbar.clientWidth);
        toolbar.querySelectorAll('button').forEach(button => {
          const bounds = button.getBoundingClientRect();
          expect(bounds.top).to.equal(toggle.getBoundingClientRect().top);
          expect(bounds.width).to.be.at.least(44);
        });
      });
    });

    it('shows an empty search result and restores the points on clear', () => {
      const search = `${panel} input[aria-label="Search"]`;
      const clear = `${panel} button[aria-label="Clear"]`;
      openTwoPointSurvey();
      cy.get(pointsButton).click();
      cy.get(clear).should('not.exist');
      cy.get(search).type('siphon');
      cy.get(panel)
        .should('contain.text', point.label)
        .and('not.contain.text', otherPoint.label);
      cy.get(search).type('x');
      cy.contains(`${panel} [role="status"]`, 'No result.').should(
        'be.visible'
      );
      cy.get(clear).click();
      cy.get(search).should('have.value', '').and('have.focus');
      cy.get(clear).should('not.exist');
      cy.get(panel)
        .should('not.contain.text', 'No result.')
        .and('contain.text', point.label)
        .and('contain.text', otherPoint.label);
    });

    it('places a draft over an existing pin and restores selection on cancel', () => {
      const pin = `${map} [aria-label="Siphon"]`;
      openTwoPointSurvey();
      cy.get(pointsButton).click();
      cy.get('[data-testid="drawing-place-new"]').click();
      cy.get('[data-testid="drawing-move-handle"]').should('be.visible');
      cy.get(pin).then(([marker]) => {
        const { top, height } = marker.getBoundingClientRect();
        cy.get(pin).click();
        cy.get(`${map} [aria-label="New point"]`).should(([draft]) => {
          expect(draft.getBoundingClientRect().bottom).to.be.closeTo(
            top + height / 2,
            2
          );
        });
      });
      cy.contains(
        '[data-testid="drawing-move-panel"] button',
        'Cancel'
      ).click();
      cy.get(pointsButton).click();
      cy.get(pin).click();
      cy.get(`${panel} a[href$="/points/1"]`).should('have.text', point.label);
    });

    it('restores hidden overlays only after a move succeeds', () => {
      const pin = `${map} [aria-label="Siphon"]`;
      const otherPin = `${map} [aria-label="Gallery"]`;
      const movePanel = '[data-testid="drawing-move-panel"]';
      const positionUrl = '/api/v1/points/1/file-positions/92';
      const startMove = () => {
        cy.get(actions).click();
        cy.get('[data-testid="action-move"]').click();
        cy.get('[data-testid="drawing-move-handle"]').should('be.visible');
        cy.get(map).click(110, 510, { force: true });
      };

      openTwoPointSurvey();
      cy.get(pin).click();
      cy.get(layersButton).click();
      cy.get(pin).should('not.exist');
      startMove();
      cy.intercept('PUT', positionUrl, { statusCode: 500 });
      cy.contains(`${movePanel} button`, 'Confirm').click();
      cy.get(`${movePanel} [role="alert"]`).should('be.visible');
      cy.get(otherPin).should('not.exist');
      cy.contains(`${movePanel} button`, 'Cancel').click();
      cy.get(layersButton).should('have.attr', 'aria-label', 'Show overlays');
      cy.get(pin).should('not.exist');

      startMove();
      mockSurveyPoints([{ ...point, u: 0.27, v: 0.62 }, otherPoint]);
      cy.intercept('PUT', positionUrl, req => req.reply({ body: req.body }));
      cy.contains(`${movePanel} button`, 'Confirm').click();
      cy.get(layersButton).should('have.attr', 'aria-label', 'Hide overlays');
      cy.get(pin).should('be.visible');
      cy.get(otherPin).should('exist');
    });

    it('refreshes the thumbnail when another point is added during a move', () => {
      const badge = '#documents [data-testid="topography-thumbnail-badge"]';
      mockEntrance(2);
      openTwoPointSurvey();
      cy.get(badge).should('contain.text', 'Points (2)');
      cy.get(`${map} [aria-label="Siphon"]`).click();
      cy.get(actions).click();
      cy.get('[data-testid="action-move"]').click();
      cy.get('[data-testid="drawing-move-handle"]').should('be.visible');
      cy.get(map).click(110, 510, { force: true });

      // Another contributor places a third point before this move is saved.
      mockEntrance(3);
      mockSurveyPoints([
        { ...point, u: 0.27, v: 0.62 },
        otherPoint,
        { pointId: 3, label: 'Shaft', u: 0.8, v: 0.4 }
      ]);
      cy.intercept('PUT', '/api/v1/points/1/file-positions/92', req =>
        req.reply({ body: req.body })
      ).as('move');
      cy.contains(
        '[data-testid="drawing-move-panel"] button',
        'Confirm'
      ).click();
      cy.wait('@move');
      cy.get(pointsButton).should('have.text', '3');
      cy.get(badge).should('contain.text', 'Points (3)');
    });

    it('offsets the long-press menu from the crosshair after zooming', () => {
      cy.viewport(390, 640);
      openSurvey();
      for (let i = 0; i < 3; i++) {
        cy.get('[data-testid="topography-zoom-in"]').click();
      }
      cy.get(map).trigger('pointerdown', 360, 550, {
        eventConstructor: 'PointerEvent',
        pointerType: 'touch',
        isPrimary: true,
        force: true
      });
      cy.get(crosshair)
        .should('be.visible')
        .and(([target]) => {
          const rect = target.getBoundingClientRect();
          expect(rect.width).to.equal(20);
          expect(rect.height).to.equal(20);
          expect(rect.left + rect.width / 2).to.equal(360);
          expect(rect.top + rect.height / 2).to.equal(550);
        });
      cy.get('[role="menu"]').should(([menu]) => {
        const rect = menu.getBoundingClientRect();
        expect(rect.right).to.be.at.most(348);
        expect(rect.bottom).to.be.at.most(538);
      });
      cy.press(Cypress.Keyboard.Keys.ESC);
      cy.get(crosshair).should('not.exist');
    });

    it('preserves panel scroll and cancels an open placement form when going offline', () => {
      const points = [
        point,
        ...Array.from({ length: 12 }, (_, i) => ({
          ...point,
          pointId: i + 2,
          label: `Station ${i + 2}`
        }))
      ];
      openSurvey(points);
      cy.get(pointsButton).click();
      cy.get(panel).scrollTo('bottom');
      const pin = `${map} [aria-label="Siphon"]`;
      cy.get(panel).then(([card]) => {
        const { scrollTop } = card;
        expect(scrollTop).to.be.greaterThan(0);
        cy.get(pin).then(([marker]) => {
          const before = marker.getBoundingClientRect();
          cy.get(map).rightclick(70, 330, { force: true });
          cy.get(crosshair).should('be.visible');
          cy.get(panel).should('not.be.visible');
          cy.get(pointsButton).should('have.attr', 'aria-expanded', 'false');
          cy.press(Cypress.Keyboard.Keys.ESC);
          cy.get(panel)
            .should('be.visible')
            .and('have.prop', 'scrollTop', scrollTop);
          cy.get(pin).should(([current]) => {
            const rect = current.getBoundingClientRect();
            expect(rect.left).to.equal(before.left);
            expect(rect.top).to.equal(before.top);
          });
        });
      });
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get('[data-testid="drawing-new"]').click();
      cy.get('[data-testid="point-label"] input').should('be.visible');
      const draftPin = `${map} [aria-label="New point"]`;
      cy.get(draftPin).should('exist');
      cy.get(panel).should('not.be.visible');
      cy.window().then(win => win.dispatchEvent(new win.Event('offline')));
      cy.get('[data-testid="point-label"] input').should('not.exist');
      cy.get(draftPin).should('not.exist');
      cy.get(panel).should('be.visible');
      cy.get(pointsButton).should('have.attr', 'aria-expanded', 'true');
      cy.window().then(win => win.dispatchEvent(new win.Event('online')));
      cy.get('[data-testid="drawing-place-new"]').should('be.visible');
      cy.get('[data-testid="point-label"] input').should('not.exist');
      cy.get(draftPin).should('not.exist');
      cy.get(`${panel} button[aria-label="Close"]`).click();
      cy.get(panel).should('not.exist');
    });

    it('keeps the placement menu closed after reconnecting', () => {
      openSurvey();
      cy.get(pointsButton).click();
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get(crosshair).should('be.visible');
      cy.window().then(win => win.dispatchEvent(new win.Event('offline')));
      cy.get(crosshair).should('not.exist');
      cy.get(panel).should('be.visible');
      cy.window().then(win => win.dispatchEvent(new win.Event('online')));
      cy.get('[data-testid="drawing-place-new"]').should('be.visible');
      cy.get(crosshair).should('not.exist');
    });

    ['edit', 'remove'].forEach(action => {
      it(`keeps the ${action} dialog closed after changing points offline`, () => {
        openTwoPointSurvey();
        cy.get(pointsButton).click();
        cy.contains(`${panel} [role="button"]`, point.label).click();
        cy.get(actions).click();
        cy.get(`[data-testid="action-${action}"]`).click();
        cy.contains('[role="dialog"] button', /^Cancel$/).should('be.visible');
        cy.window().then(win => win.dispatchEvent(new win.Event('offline')));
        cy.contains('[role="dialog"] button', /^Cancel$/).should('not.exist');
        cy.get(`${panel} button[aria-label="Points"]`).click();
        cy.contains(`${panel} [role="button"]`, otherPoint.label).click();
        cy.get(`${panel} a[href$="/points/2"]`).should('be.visible');
        cy.window().then(win => win.dispatchEvent(new win.Event('online')));
        cy.get(actions).should('be.visible');
        cy.contains('[role="dialog"] button', /^Cancel$/).should('not.exist');
      });
    });

    const savePoint = '[data-testid="save-drawing-point"]';
    const pointName = '[data-testid="point-label"] input';
    const saveThenDisconnect = (method, pathname, response) => {
      let release;
      const pending = new Cypress.Promise(resolve => {
        release = resolve;
      });
      let started = false;
      cy.intercept({ method, pathname, times: 1 }, req => {
        started = true;
        return pending.then(() => req.reply(response));
      }).as('pointSave');
      cy.get(savePoint).click();
      cy.wrap(null).should(() => expect(started).to.equal(true));
      cy.window().then(win => win.dispatchEvent(new win.Event('offline')));
      cy.get(savePoint).should('be.disabled');
      cy.then(() => release());
      cy.wait('@pointSave');
    };

    it('keeps a failed creation and its error until the user retries online', () => {
      openSurvey();
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get('[data-testid="drawing-new"]').click();
      cy.get(pointName).type('P25');
      const description = 'textarea[name="description"]';
      cy.get(description).type('Upper gallery');
      saveThenDisconnect('POST', '/api/v1/points', { statusCode: 500 });
      cy.contains('form [role="alert"]', 'A server error occurred').should(
        'be.visible'
      );
      cy.get(pointName).should('have.value', 'P25');
      cy.get(description).should('have.value', 'Upper gallery');
      cy.get(savePoint).should('be.disabled');
      cy.intercept('POST', '/api/v1/points', { body: { id: 7 } }).as('retry');
      cy.window().then(win => win.dispatchEvent(new win.Event('online')));
      cy.get(savePoint).should('be.enabled').click();
      cy.wait('@retry').its('request.body').should('include', {
        label: 'P25',
        description: 'Upper gallery'
      });
      cy.get(savePoint).should('not.exist');
    });

    it('keeps a failed association open for cancellation while offline', () => {
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/points' },
        {
          body: {
            points: [{ id: 7, label: 'P25', underground: true, association }],
            total: 1
          }
        }
      );
      openSurvey();
      cy.get(pointsButton).click();
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get('[data-testid="drawing-associate"]').click();
      cy.contains('[role="button"]', 'P25 #7').click();
      saveThenDisconnect('PUT', '/api/v1/points/7/file-positions/92', {
        statusCode: 500
      });
      cy.contains('form [role="alert"]', 'A server error occurred').should(
        'be.visible'
      );
      cy.get(savePoint).should('be.disabled');
      cy.contains('button', /^Cancel$/).click();
      cy.get(savePoint).should('not.exist');
      cy.get(panel).should('be.visible');
      cy.window().then(win => win.dispatchEvent(new win.Event('online')));
      cy.get('[data-testid="drawing-place-new"]').should('be.visible');
      cy.get(savePoint).should('not.exist');
    });

    it('closes the edit form when a save succeeds after disconnecting', () => {
      openTwoPointSurvey();
      cy.get(pointsButton).click();
      cy.contains(`${panel} [role="button"]`, point.label).click();
      cy.get(actions).click();
      cy.get('[data-testid="action-edit"]').click();
      cy.get(pointName).clear();
      cy.get(pointName).type('New label');
      const updated = {
        id: 1,
        label: 'New label',
        underground: true,
        association
      };
      cy.intercept('GET', '/api/v1/points/1', { body: updated });
      saveThenDisconnect('PATCH', '/api/v1/points/1', { body: updated });
      cy.get(savePoint).should('not.exist');
      cy.get(`${panel} a[href$="/points/1"]`).should(
        'have.text',
        updated.label
      );
    });

    ['failure', 'success'].forEach(outcome => {
      it(`handles a pending removal's ${outcome} after switching points offline`, () => {
        let releaseRemoval;
        const canRespond = new Cypress.Promise(resolve => {
          releaseRemoval = resolve;
        });
        const succeeded = outcome === 'success';
        cy.intercept(
          { method: 'DELETE', pathname: '/api/v1/points/1/file-positions/92' },
          req =>
            canRespond.then(() =>
              req.reply({ statusCode: succeeded ? 204 : 500 })
            )
        ).as('removePosition');
        openTwoPointSurvey();
        cy.get(pointsButton).click();
        cy.contains(`${panel} [role="button"]`, point.label).click();
        cy.get(actions).click();
        cy.get('[data-testid="action-remove"]').click();
        cy.contains('[role="dialog"] button', /^Remove$/).click();
        cy.contains('[role="dialog"] button', /^Remove$/).should('be.disabled');
        cy.window().then(win => win.dispatchEvent(new win.Event('offline')));
        cy.contains('[role="dialog"] button', /^Remove$/).should('not.exist');
        cy.get(`${panel} button[aria-label="Points"]`).click();
        cy.contains(`${panel} [role="button"]`, otherPoint.label).click();
        const otherPointLink = `${panel} a[href$="/points/2"]`;
        cy.get(otherPointLink).should('be.visible');
        if (succeeded) mockSurveyPoints([otherPoint]);
        cy.then(() => releaseRemoval());
        cy.wait('@removePosition');
        const removedPin = `${map} [aria-label="Siphon"]`;
        cy.get(removedPin).should(succeeded ? 'not.exist' : 'exist');
        if (!succeeded) {
          const errorMessage = 'A server error occurred';
          const alert = `${panel} [role="alert"]`;
          cy.contains(alert, errorMessage)
            .should('be.visible')
            .and('contain.text', point.label)
            .within(() => {
              cy.get('button[aria-label="Close"]').click();
            });
          cy.contains(alert, errorMessage).should('not.exist');
          cy.get(otherPointLink).should('be.visible');
        }
        cy.window().then(win => win.dispatchEvent(new win.Event('online')));
        cy.get(actions).click();
        cy.get('[data-testid="action-remove"]').should(
          'not.have.attr',
          'aria-disabled',
          'true'
        );
        cy.get(otherPointLink).should('be.visible');
      });
    });

    it('reads badges from each page of candidates without loading individual documents', () => {
      const candidates = Array.from({ length: 11 }, (_, i) => ({
        id: i + 1,
        label: `Station ${i + 1}`,
        underground: true,
        association,
        documentCount: i
      }));
      cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
        const page = Number(req.query.page);
        const size = Number(req.query.size);
        req.reply({
          points: candidates.slice((page - 1) * size, page * size),
          total: candidates.length
        });
      }).as('candidates');
      openSurvey([{ ...point, label: candidates[0].label, documentCount: 0 }]);
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get('[data-testid="drawing-associate"]').click();
      cy.wait('@candidates').its('request.query.page').should('equal', '1');
      cy.contains('[role="button"]', 'Station 1 #1').should(
        'have.attr',
        'aria-disabled',
        'true'
      );
      cy.get('[aria-label="Documents (0)"]').should('not.exist');
      cy.contains('[role="button"]', 'Station 2 #2')
        .find('[aria-label="Documents (1)"]')
        .should('exist');
      cy.contains('[role="dialog"] button', /^2$/).click();
      cy.wait('@candidates').its('request.query.page').should('equal', '2');
      cy.contains('[role="button"]', 'Station 11 #11')
        .find('[aria-label="Documents (10)"]')
        .should('be.visible');
      cy.get('@candidates.all').should('have.length', 2);
      cy.get('@documentRequests.all').should('have.length', 0);
    });

    it('paginates embedded documents without requesting any document pages', () => {
      const documents = Array.from({ length: 21 }, (_, index) => ({
        id: index + 10,
        title: `Report ${21 - index}`,
        type: 'Report'
      }));
      cy.intercept('GET', '/api/v1/points/1', {
        body: { id: 1, label: point.label, underground: true, documents }
      }).as('pointDetail');
      openSurvey([{ ...point, documentCount: documents.length }]);
      cy.get(`${map} [aria-label="Siphon"]`).click();
      const links = `${panel} a[href*="/documents/"]`;
      cy.get(links)
        .should('have.length', 20)
        .first()
        .should('have.text', 'Report 1');
      cy.contains(`${panel} button`, /^2$/).click();
      cy.get(links).should('have.length', 1).and('have.text', 'Report 21');
      cy.get('@pointDetail.all').should('have.length', 1);
      cy.get('@documentRequests.all').should('have.length', 0);
    });

    it('reveals a selected pin when the hidden panel grows as its reports load', () => {
      const documents = Array.from({ length: 12 }, (_, i) => ({
        id: i + 10,
        title: `Survey report ${i + 1}`,
        type: 'Report',
        isValidated: true
      }));
      let releaseResponse;
      const canRespond = new Cypress.Promise(resolve => {
        releaseResponse = resolve;
      });
      cy.intercept('GET', '/api/v1/points/1', req =>
        canRespond.then(() =>
          req.reply({
            body: { id: 1, label: point.label, underground: true, documents }
          })
        )
      ).as('reports');
      openSurvey([{ ...point, documentCount: documents.length }]);
      const pin = `${map} [aria-label="Siphon"] svg`;
      cy.get(`${map} [aria-label="Siphon"]`).click({ force: true });
      cy.get(`${panel} a[href$="/points/1"]`).should('be.visible');
      const getGap = icon => {
        const card = icon.ownerDocument.querySelector(panel);
        return (
          card.getBoundingClientRect().top - icon.getBoundingClientRect().bottom
        );
      };
      cy.get(pin)
        .first()
        .should(([icon]) => expect(getGap(icon)).to.be.greaterThan(0));
      cy.get(map).rightclick(70, 330, { force: true });
      cy.get(panel)
        .should('not.be.visible')
        .then(() => releaseResponse());
      cy.wait('@reports');
      cy.get(panel).should('contain.text', 'Survey report 1');
      cy.get(pin)
        .first()
        .should(([icon]) => expect(getGap(icon)).to.be.lessThan(0));
      cy.press(Cypress.Keyboard.Keys.ESC);
      cy.get(panel).should('be.visible');
      cy.get(pin)
        .first()
        .should(([icon]) => expect(getGap(icon)).to.be.closeTo(12, 1));
    });
  });

  it('creates an underground point, moves it explicitly and removes only its position', () => {
    cy.loginAs();
    const drawing = '[data-testid="topography-map"]';
    const positions = '/api/v1/points/7/file-positions/92';
    const existing = {
      pointId: 6,
      association,
      label: 'Siphon',
      documentCount: 2,
      u: 0.75,
      v: 0.25
    };
    let markers = [];
    let rejectFirstPlacement = true;
    cy.intercept('GET', '/images/caves/survey.svg', {
      headers: { 'content-type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="white"/></svg>'
    });
    cy.intercept({ method: 'GET', pathname: '/api/v1/files/92/points' }, req =>
      req.reply({
        body: {
          fileId: 92,
          associations: [association],
          pageNumber: 1,
          points: [existing, ...markers]
        }
      })
    ).as('markers');
    cy.intercept({ method: 'POST', pathname: '/api/v1/points' }, req => {
      const { label, networkId, underground, initialPosition } = req.body;
      expect(label).to.equal('P25');
      expect(req.body).not.to.have.property('caveId');
      expect(networkId).to.equal(9);
      expect(underground).to.equal(true);
      expect(initialPosition.fileId).to.equal(92);
      expect(initialPosition.u).to.be.closeTo(0.5, 0.05);
      expect(initialPosition.pageNumber).to.equal(1);
      if (rejectFirstPlacement) {
        rejectFirstPlacement = false;
        req.reply({ statusCode: 400, body: { message: 'Invalid position' } });
        return;
      }
      markers = [
        { pointId: 7, label, association, documentCount: 0, ...initialPosition }
      ];
      req.reply({ body: { id: 7, label, association, underground } });
    }).as('create');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/points/7' },
      {
        body: {
          id: 7,
          label: 'P25',
          documents: [],
          association,
          underground: true,
          description:
            'Climb above the **shaft** to reach the gallery. '.repeat(5)
        }
      }
    );
    cy.intercept({ method: 'PUT', pathname: positions }, req => {
      expect(req.body.u).to.be.lessThan(0.5);
      markers = [{ ...markers[0], ...req.body }];
      req.reply({ body: markers[0] });
    }).as('move');
    cy.intercept({ method: 'DELETE', pathname: positions }, req => {
      markers = [];
      req.reply({ statusCode: 204 });
    }).as('removePosition');
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('#documents img[alt="Survey.svg"]').click();
    cy.wait('@markers');
    cy.get(pointsButton).should('be.visible').and('have.text', 'Points (1)');
    cy.get(`${drawing} [aria-label="Siphon"]`).should(
      'have.attr',
      'data-document-count',
      '2'
    );
    cy.get(`${drawing} [aria-label="Siphon"] text`).should('have.text', '2');
    cy.get(`${drawing} [aria-label="Siphon"] svg svg`).should(([icon]) => {
      expect(icon.getBoundingClientRect().width).to.be.closeTo(12, 0.1);
    });
    cy.get(drawing).rightclick('center', { force: true });
    cy.get('[data-testid="drawing-new"]').click();
    cy.get('[data-testid="point-label"] input').type('P25');
    cy.get('[data-testid="save-drawing-point"]').click();
    cy.wait('@create').its('response.statusCode').should('equal', 400);
    cy.get('[data-testid="point-label"] input').should('have.value', 'P25');
    cy.get('[data-testid="save-drawing-point"]').click();
    cy.wait('@create').its('response.statusCode').should('equal', 200);
    const pin = `${drawing} [aria-label="P25"]`;
    cy.get(`${pin} [data-testid="point-map-marker"]`).should('be.visible');
    cy.get(pin).should('not.have.attr', 'data-document-count');
    cy.get(`${viewer} a[href$="/points/7"]`).should('have.text', 'P25');
    cy.get(pointsButton)
      .should('have.text', 'Points (2)')
      .and('have.attr', 'aria-expanded', 'true');
    cy.contains(`${viewer} button`, 'Read more').click();
    cy.contains(`${viewer} button`, 'Show less').click();
    const actions =
      '[data-testid="drawing-point-panel"] button[aria-label="actions"]';
    // Selecting or moving another point should keep the existing Leaflet layer.
    cy.get(`${drawing} [aria-label="Siphon"]`).as('siphon', { type: 'static' });
    cy.get(pointsButton).click();
    cy.get(pin).click({ force: true });
    cy.get('@siphon').should(([marker]) =>
      expect(marker.isConnected).to.equal(true)
    );
    cy.get(actions).click();
    cy.get('[data-testid="action-move"]').click();
    cy.get('[data-testid="drawing-move-handle"]').should('be.visible');
    cy.get('[data-testid="drawing-move-panel"]').should('be.visible');
    cy.get(drawing).click(350, 330, { force: true });
    cy.get('[data-testid="drawing-move-handle"]').should(([handle]) => {
      const rect = handle.getBoundingClientRect();
      expect(rect.left + rect.width / 2).to.be.closeTo(350, 2);
    });
    cy.get('@siphon').should(([marker]) =>
      expect(marker.isConnected).to.equal(true)
    );
    cy.contains(`${viewer} button`, 'Confirm').click();
    cy.wait('@move');
    cy.get(actions).click();
    cy.get('[data-testid="action-remove"]').click();
    cy.get('[role="dialog"]').last().contains('button', 'Remove').click();
    cy.wait('@removePosition');
    cy.get(pin).should('not.exist');
  });

  ['new', 'associate'].forEach(mode => {
    it(`previews the position before opening the ${mode} form from the panel`, () => {
      const mobile = mode === 'associate';
      cy.viewport(mobile ? 390 : 900, 844);
      cy.loginAs();
      const point = { id: 7, label: 'P25', association, underground: true };
      const place = `[data-testid="drawing-place-${mode}"]`;
      const handle = '[data-testid="drawing-move-handle"]';
      const movePanel = '[data-testid="drawing-move-panel"]';
      const save = '[data-testid="save-drawing-point"]';
      const writes = [];
      cy.intercept('GET', '/images/caves/survey.svg', {
        headers: { 'content-type': 'image/svg+xml' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"/>'
      });
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/files/92/points' },
        {
          body: {
            fileId: 92,
            associations: [association],
            pageNumber: 1,
            points: []
          }
        }
      );
      cy.intercept({ method: 'GET', pathname: '/api/v1/points' }, req => {
        expect(req.query.networkId).to.eq('9');
        expect(req.query.underground).to.eq('true');
        expect(req.query).not.to.have.property('caveId');
        req.reply({ points: [{ ...point, documentCount: 1 }], total: 1 });
      });
      cy.intercept('GET', '/api/v1/points/7', {
        body: {
          ...point,
          documents: [{ id: 12, title: 'Survey', type: 'Report' }]
        }
      });
      cy.intercept({ method: 'POST', pathname: '/api/v1/points' }, req => {
        writes.push(req.body.initialPosition);
        req.reply({ body: point });
      }).as('new');
      cy.intercept('PUT', '/api/v1/points/7/file-positions/92', req => {
        writes.push(req.body);
        req.reply({ body: req.body });
      }).as('associate');
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('#documents img[alt="Survey.svg"]').click();
      cy.get(pointsButton)
        .should('have.text', mobile ? '0' : 'Points (0)')
        .click();
      cy.contains(
        '[data-testid="drawing-point-panel"] [role="status"]',
        'No points on this topography.'
      ).should('be.visible');
      cy.get(layersButton).should('not.exist');
      cy.get(place).should(([button]) => {
        const title = button
          .closest('[data-testid="drawing-point-panel"]')
          .querySelector('h2');
        const header = title.getBoundingClientRect();
        const rect = button.getBoundingClientRect();
        expect(rect.top + rect.height / 2).to.be.closeTo(
          header.top + header.height / 2,
          1
        );
        expect(button.textContent.trim()).to.equal(mobile ? '' : 'New');
      });
      cy.get(place).click();
      cy.get(handle).should('be.visible');
      cy.get(pointsButton).should('not.exist');
      cy.get(save).should('not.exist');
      cy.contains(`${movePanel} button`, 'Cancel').click();
      cy.get(handle).should('not.exist');
      cy.get(place).click();
      cy.get(handle).should('be.visible');
      cy.get('[data-testid="topography-map"]').click(
        mobile ? 115 : 350,
        mobile ? 442 : 330,
        { force: true }
      );
      cy.contains(`${movePanel} button`, 'Confirm').click();
      cy.get(handle).should('not.exist');
      if (mode === 'new') {
        cy.get('[data-testid="point-label"] input').type('P25');
      } else {
        cy.contains('[role="button"]', 'P25')
          .should('contain.text', 'P25 #7')
          .find('[aria-label="Documents (1)"]')
          .should('be.visible');
        cy.get('@documentRequests.all').should('have.length', 0);
        cy.contains('[role="button"]', 'P25').click();
      }
      cy.get(save)
        .should('be.enabled')
        .then(() => expect(writes).to.be.empty);
      cy.get(save).click();
      cy.wait(`@${mode}`).then(() => {
        expect(writes).to.have.length(1);
        expect(writes[0].u).to.be.lessThan(0.5);
      });
    });
  });

  [390, 760].forEach(width => {
    it(`keeps visible pins still, reveals covered pins and locates list selections at ${width}px`, () => {
      const mobile = width === 390;
      const panel = '[data-testid="drawing-point-panel"]';
      const pin = name =>
        `[data-testid="topography-map"] [aria-label="${name}"]`;
      const points = [
        { pointId: 1, label: 'Siphon', u: 0.8, v: 0.2, documentCount: 12 },
        {
          pointId: 2,
          label: 'Gallery at the far end of the underground river',
          u: 0.18,
          v: mobile ? 0.91 : 0.2,
          documentCount: 0
        }
      ];
      cy.viewport(width, 844);
      cy.intercept('GET', '/images/caves/survey.svg', {
        headers: { 'content-type': 'image/svg+xml' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="800"><rect width="400" height="800" fill="white"/></svg>'
      });
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/files/92/points' },
        {
          body: { fileId: 92, points }
        }
      );
      points.forEach(({ pointId, label }) => {
        const documents =
          pointId === 1
            ? [
                {
                  id: 12,
                  type: 'Report',
                  title: 'Siphon survey',
                  datePublication: '2026-09-05',
                  description: 'Low water level.'
                }
              ]
            : [];
        cy.intercept(
          { method: 'GET', pathname: `/api/v1/points/${pointId}` },
          {
            delay: 300,
            body: { id: pointId, label, underground: true, documents }
          }
        );
      });
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('#documents img[alt="Survey.svg"]').click();
      cy.get(`${pin('Siphon')} text`).should('have.text', '12');
      cy.get(pointsButton)
        .should('have.text', '2')
        .and('have.attr', 'aria-label', 'Points (2)');
      cy.get(fit).then(([button]) => {
        const before = button.getBoundingClientRect();
        cy.get(pointsButton).click();
        cy.get(pointsButton).should('have.attr', 'aria-expanded', 'true');
        cy.get(panel).should(([card]) => {
          expect(card.getBoundingClientRect().bottom).to.be.lessThan(
            before.top
          );
        });
        cy.get(fit).should(([active]) => {
          expect(active.getBoundingClientRect().left).to.equal(before.left);
        });
        cy.get(pointsButton)
          .should(([toggle]) => {
            const rect = toggle.getBoundingClientRect();
            expect(rect.top).to.equal(before.top);
            expect(rect.right).to.be.lessThan(width);
          })
          .click();
        cy.get(panel).should('not.exist');
      });
      cy.get(pin('Siphon')).then(([marker]) => {
        const before = marker.getBoundingClientRect();
        cy.get(pin('Siphon')).click();
        cy.get(`${panel} a[href$="/points/1"]`).should('be.visible');
        cy.get(`${panel} time`)
          .parent()
          .should('have.text', '09/05/2026 — Low water level.');
        cy.get(pin('Siphon')).should(([active]) => {
          const after = active.getBoundingClientRect();
          expect(after.left).to.be.closeTo(before.left, 1);
          expect(after.bottom).to.be.closeTo(before.bottom, 1);
        });
      });
      cy.get(`${panel} button[aria-label="Points"]`).click();
      cy.contains(`${panel} [role="button"]`, 'Siphon').click();
      cy.get(pin('Siphon')).should(([marker]) => {
        const rect = marker.getBoundingClientRect();
        expect(rect.left + rect.width / 2).to.be.closeTo(
          mobile ? width / 2 : width / 2 + 190,
          2
        );
        expect(rect.bottom).to.be.closeTo(844 * (mobile ? 0.31 : 0.5), 2);
      });
      cy.get(`${panel} button[aria-label="Close"]`).click();
      cy.get(fit).click();
      cy.get(pin(points[1].label)).click();
      cy.get(`${panel} a[href$="/points/2"]`).should(([link]) => {
        const lines = link.getClientRects();
        const icon = link
          .closest('h2')
          .querySelector('img')
          .getBoundingClientRect();
        expect(lines.length).to.be.greaterThan(1);
        expect(lines[0].left).to.be.greaterThan(icon.right);
        expect(lines[1].left).to.be.closeTo(icon.left, 1);
      });
      cy.get(`${panel} [role="alert"]`).should('be.visible');
      cy.get(pin(points[1].label)).should(([marker]) => {
        const card = marker.ownerDocument
          .querySelector(panel)
          .getBoundingClientRect();
        const rect = marker.querySelector('svg').getBoundingClientRect();
        const gap = mobile ? card.top - rect.bottom : rect.left - card.right;
        expect(gap).to.be.closeTo(12, 1);
      });
    });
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
              {
                id: 1,
                fileName: 'survey.pdf',
                completePath: '/survey.pdf',
                thumbnails: { small: '/survey-first-page.webp' }
              },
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
    cy.intercept('/survey-first-page.webp', {
      headers: { 'content-type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="64" height="48" fill="white"/></svg>'
    }).as('surveyThumbnail');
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
    cy.contains('#documents a', 'survey.pdf').scrollIntoView();
    cy.contains('#documents a', 'survey.pdf')
      .should('be.visible')
      .and('have.attr', 'aria-haspopup', 'dialog');
    cy.get('#documents button[aria-label="Download survey.pdf"]').should(
      'not.exist'
    );
    cy.get('#documents [data-testid="topography-pdf-badge"]').should(
      'have.text',
      'PDF · 3 sheets'
    );
    cy.wait('@surveyThumbnail');
    cy.get('#documents img[alt="survey.pdf"]').should('be.visible');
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
