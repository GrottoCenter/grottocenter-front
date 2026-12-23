const modelUrl = 'https://models.example.org/documents/cave-scan.glb';
const modelRequest = {
  method: 'GET',
  hostname: 'models.example.org',
  pathname: '/documents/cave-scan.glb'
};
const previewUrl = 'https://models.example.org/previews/cave-scan.glb';
const previewRequest = {
  ...modelRequest,
  pathname: '/previews/cave-scan.glb'
};
const modelFile = {
  id: 12,
  fileName: 'cave-scan.glb',
  completePath: modelUrl,
  modelPreviewUrl: modelUrl,
  thumbnails: {
    small: null,
    medium: 'https://models.example.org/thumbnails/medium/cave-scan.webp',
    large: 'https://models.example.org/thumbnails/large/cave-scan.webp'
  }
};
const document = {
  id: 1,
  title: 'Cave scan',
  type: 'Topographic Data',
  isValidated: true,
  isDeleted: false,
  files: [modelFile],
  authors: [],
  authorsOrganization: [],
  massifs: [],
  entrances: []
};
const modelResponse = {
  fixture: 'model-preview.glb,null',
  headers: {
    'content-type': 'model/gltf-binary',
    'access-control-allow-origin': '*'
  }
};
const viewerSelector = '[data-testid="model-viewer"]';
const openModel = () => cy.get('button[aria-label="cave-scan.glb"]').click();

const interceptDocumentWithPreview = () =>
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/documents/1' },
    {
      body: {
        ...document,
        files: [{ ...modelFile, modelPreviewUrl: previewUrl }]
      }
    }
  );

const triggerPointer = (name, button, buttons, clientX, clientY) =>
  cy.get(viewerSelector).shadow().find('.userInput').trigger(name, {
    eventConstructor: 'PointerEvent',
    pointerId: 1,
    pointerType: 'mouse',
    button,
    buttons,
    clientX,
    clientY
  });

const expectCentered = (element, frame, verticalTolerance = 2) => {
  const bounds = element.getBoundingClientRect();
  const container = frame.getBoundingClientRect();
  expect(
    Math.abs(bounds.x + bounds.width / 2 - container.x - container.width / 2)
  ).to.be.lessThan(2);
  expect(
    Math.abs(bounds.y + bounds.height / 2 - container.y - container.height / 2)
  ).to.be.lessThan(verticalTolerance);
};

const stubFullscreen = () => {
  // Native fullscreen rejects synthetic clicks in CI browsers. Simulate the
  // browser API so requests, fullscreenchange events and controls stay tested.
  cy.get('[data-testid="lightbox-stage"]').then(([frame]) => {
    const doc = frame.ownerDocument;
    let fullscreenElement = null;
    const changeFullscreen = element => {
      fullscreenElement = element;
      doc.dispatchEvent(new doc.defaultView.Event('fullscreenchange'));
      return Promise.resolve();
    };
    cy.stub(doc, 'fullscreenElement').get(() => fullscreenElement);
    cy.stub(frame, 'requestFullscreen')
      .callsFake(() => changeFullscreen(frame))
      .as('requestFullscreen');
    cy.stub(doc, 'exitFullscreen')
      .callsFake(() => changeFullscreen(null))
      .as('exitFullscreen');
  });
};

const visitDocument = onBeforeLoad => {
  cy.visit('/documents/1', {
    onBeforeLoad: win => {
      win.localStorage.setItem('selectedLanguage', 'en');
      onBeforeLoad?.(win);
    }
  });
  cy.contains('h1', 'Cave scan', { timeout: 60000 }).should('be.visible');
};

describe('Document 3D preview', () => {
  beforeEach(() => {
    cy.viewport(1280, 900);
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      {
        body: document
      }
    );
    cy.intercept('https://models.example.org/thumbnails/**', {
      fixture: 'model-preview.svg',
      headers: { 'content-type': 'image/svg+xml' }
    }).as('thumbnail');
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/languages' },
      { body: { languages: [] } }
    );
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/licenses' },
      { body: { licenses: [] } }
    );
  });

  [1280, 390].forEach(width => {
    it(
      `shows measured loading feedback at ${width}px until the model is ready`,
      { defaultCommandTimeout: 15000 },
      () => {
        let releaseModel;
        cy.viewport(width, 900);
        cy.intercept(
          modelRequest,
          request =>
            new Promise(resolve => {
              releaseModel = () => {
                request.reply(modelResponse);
                resolve();
              };
            })
        );
        visitDocument();
        openModel();
        cy.wrap(null, { timeout: 30000 }).should(() =>
          expect(releaseModel).to.be.a('function')
        );
        cy.get('[data-testid="loading-indicator"] [role="progressbar"]')
          .should('be.visible')
          .find('svg')
          .should('be.visible');
        cy.get(viewerSelector).then(([viewer]) => {
          viewer.dispatchEvent(
            new CustomEvent('progress', { detail: { totalProgress: 0.42 } })
          );
        });
        cy.get('[data-testid="loading-indicator"]').scrollIntoView();
        cy.get('[data-testid="loading-indicator"] [role="progressbar"]')
          .should('be.visible')
          .and('have.attr', 'aria-valuenow', '42');
        cy.get('[data-testid="loading-indicator"]')
          .should('contain', '42%')
          .and(([indicator]) => {
            const bounds = indicator.getBoundingClientRect();
            expect(bounds.left).to.be.at.least(0);
            expect(bounds.right).to.be.at.most(width);
          });
        cy.screenshot(`model-loading-${width}px`, { capture: 'viewport' });
        cy.then(() => releaseModel());
        cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
          'have.attr',
          'data-status',
          'ready'
        );
        cy.get('[data-testid="loading-indicator"]').should('not.exist');
      }
    );

    it(`opens a model directly from the entrance gallery at ${width}px`, () => {
      cy.viewport(width, 900);
      cy.intercept('**/modelViewer*.js*').as('modelRuntime');
      cy.intercept(previewRequest, modelResponse).as('modelFile');
      cy.intercept(modelRequest, modelResponse).as('originalModel');
      cy.intercept(
        { method: 'GET', pathname: '/api/v1/entrances/42' },
        {
          body: {
            id: 42,
            name: 'Test entrance',
            isDeleted: false,
            documents: [
              {
                ...document,
                type: 'Interactive Resource',
                identifierType: 'URL',
                identifier: 'https://models.example.org/scan',
                files: [
                  { ...modelFile, modelPreviewUrl: previewUrl },
                  { id: 14, fileName: 'notes.pdf', completePath: '/notes.pdf' }
                ]
              },
              {
                id: 2,
                title: 'Entrance photo',
                type: 'Image',
                files: [
                  {
                    id: 13,
                    fileName: 'photo.jpg',
                    completePath: modelFile.thumbnails.medium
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
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('img[alt="cave-scan.glb"]', { timeout: 30000 }).scrollIntoView();
      cy.get('img[alt="cave-scan.glb"]')
        .should('be.visible')
        .and(image => expect(image[0].naturalWidth).to.be.greaterThan(0))
        .and('have.css', 'object-fit', 'contain');
      cy.get(
        '[data-testid="document-gallery"] [data-testid="model-thumbnail-badge"]'
      ).should('be.visible');
      cy.contains('Other documents').should('not.exist');
      cy.contains('notes.pdf').should('not.exist');
      cy.get('@modelFile.all').should('have.length', 0);
      cy.get('@modelRuntime.all').should('have.length', 0);
      cy.get('button[aria-label="photo.jpg"]').click();
      if (width < 600) cy.swipeLightbox('previous');
      else cy.get('button[aria-label="Previous media"]').click();
      cy.get('[data-testid="model-preview-start"]').should('be.visible');
      cy.get('[data-testid="model-preview-original"]').should('not.exist');
      cy.get('@modelFile.all').should('have.length', 0);
      cy.get('@modelRuntime.all').should('have.length', 0);
      cy.get('[role="dialog"] button[aria-label="Close"]').click();
      cy.get('button[aria-label="cave-scan.glb"]').click();
      cy.wait('@modelFile', { requestTimeout: 30000 });
      cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
        'have.attr',
        'data-status',
        'ready'
      );
      cy.location('pathname').should('eq', '/ui/entrances/42');
      cy.contains('[data-testid="lightbox-caption"] a', 'Cave scan').should(
        'have.attr',
        'href',
        '/ui/documents/1'
      );
      cy.get('[data-testid="model-preview-zoom-in"]').should('be.visible');
      cy.get('[data-testid="model-preview-controls"]')
        .find('[data-testid="model-preview-original"]')
        .should('be.visible');
      cy.get('button[aria-label="Next media"]').click();
      cy.get(viewerSelector).should('not.exist');
      if (width < 600) cy.swipeLightbox('previous');
      else cy.get('button[aria-label="Previous media"]').click();
      cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
        'have.attr',
        'data-status',
        'ready'
      );
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.src).to.equal(previewUrl);
      });
      cy.get('@originalModel.all').should('have.length', 0);
      cy.get('[role="dialog"] button[aria-label="Close"]').click();
      cy.get(viewerSelector).should('not.exist');
    });
  });

  it('loads on demand and keeps mouse, zoom and reset controls working', () => {
    cy.intercept('**/modelViewer*.js*').as('modelRuntime');
    // Exercise the production API contract without depending on a live scan.
    cy.intercept(modelRequest, {
      ...modelResponse,
      delay: 500
    }).as('modelFile');
    visitDocument();
    cy.get('[data-testid="model-preview"]').should('not.exist');
    cy.get(viewerSelector).should('not.exist');
    cy.get('[data-testid="model-thumbnail-badge"]').should('be.visible');
    cy.get('img[alt="cave-scan.glb"]').should('be.visible');
    cy.wait('@thumbnail')
      .its('request.url')
      .should('be.oneOf', [
        modelFile.thumbnails.medium,
        modelFile.thumbnails.large
      ]);
    cy.get('[data-testid="model-preview-background"]').should('not.exist');
    cy.get('@modelFile.all').should('have.length', 0);
    cy.get('@modelRuntime.all').should('have.length', 0);
    cy.contains('a', 'cave-scan.glb')
      .should('be.visible')
      .and('have.attr', 'href', modelUrl)
      .and('have.attr', 'target', '_blank')
      .and('not.have.attr', 'download');
    openModel();
    cy.wait('@modelRuntime');
    cy.get('[data-testid="model-preview-overlay"] [role="progressbar"]').should(
      ([spinner]) => {
        expectCentered(spinner, spinner.parentElement, 40);
      }
    );
    // The first request follows the lazy engine import, which can take longer
    // than Cypress's 5-second request timeout on a cold development server.
    cy.wait('@modelFile', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get(viewerSelector).should(([viewer]) => {
      expect(viewer.cameraControls).to.eq(true);
    });
    cy.get('[data-testid="model-preview-background"]')
      .should('have.attr', 'aria-label', 'Dark background')
      .click();
    cy.get('[data-testid="model-preview-frame"]')
      .should('have.attr', 'data-background', 'dark')
      .and('have.css', 'background-color', 'rgb(33, 33, 33)');
    cy.get('[data-testid="model-preview-background"]')
      .should('have.attr', 'aria-label', 'Light background')
      .click();
    cy.get('[data-testid="model-preview-frame"]')
      .should('have.attr', 'data-background', 'light')
      .and('have.css', 'background-color', 'rgb(245, 245, 245)');
    cy.get('[data-testid="lightbox-caption"]').should(
      'contain.text',
      'Cave scan'
    );
    cy.get('[data-testid="lightbox-caption-toggle"]').click();
    cy.get('[data-testid="lightbox-caption"]').should('not.be.visible');
    cy.get('[data-testid="model-preview-controls"]').should(([controls]) => {
      const rect = controls.getBoundingClientRect();
      const frame = controls.parentElement.getBoundingClientRect();
      expect(
        Math.abs(rect.x + rect.width / 2 - frame.x - frame.width / 2)
      ).to.be.lessThan(2);
      expect(frame.bottom - rect.bottom).to.be.within(15, 18);
    });

    cy.get(viewerSelector).then(([viewer]) => {
      cy.wrap(viewer.getCameraOrbit().radius).as('initialRadius');
    });
    cy.get('[data-testid="model-preview-zoom-in"]').click();
    cy.get('@initialRadius').then(radius => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.getCameraOrbit().radius).to.be.lessThan(radius);
      });
    });
    cy.get(viewerSelector).then(([viewer]) => {
      cy.wrap(viewer.getCameraOrbit().radius).as('zoomedRadius');
    });
    cy.get('[data-testid="model-preview-zoom-out"]').click();
    cy.get('@zoomedRadius').then(radius => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.getCameraOrbit().radius).to.be.greaterThan(radius);
      });
    });
    cy.get('[data-testid="model-preview-reset"]').click();
    cy.get(viewerSelector).should(([viewer]) => {
      expect(viewer.cameraOrbit).to.eq('0deg 75deg auto');
    });

    // Send pointer events to the actual interactive surface in the shadow DOM,
    // including after the controls have taken focus.
    triggerPointer('pointerdown', 0, 1, 200, 200);
    triggerPointer('pointermove', 0, 1, 300, 220);
    triggerPointer('pointerup', 0, 0, 300, 220);
    cy.get(viewerSelector).should(([viewer]) => {
      expect(Math.abs(viewer.getCameraOrbit().theta)).to.be.greaterThan(0.1);
    });
    cy.get(viewerSelector).then(([viewer]) => {
      cy.wrap(viewer.getCameraOrbit().radius).as('beforeWheelRadius');
    });
    cy.get(viewerSelector)
      .shadow()
      .find('.userInput')
      .trigger('wheel', { eventConstructor: 'WheelEvent', deltaY: -100 });
    cy.get('@beforeWheelRadius').then(radius => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.getCameraOrbit().radius).to.be.lessThan(radius);
      });
    });
    cy.get(viewerSelector).then(([viewer]) => {
      cy.wrap(viewer.getCameraTarget().x).as('beforePanX');
    });
    triggerPointer('pointerdown', 2, 2, 200, 200);
    triggerPointer('pointermove', 2, 2, 250, 230);
    triggerPointer('pointerup', 2, 0, 250, 230);
    cy.get('@beforePanX').then(x => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(Math.abs(viewer.getCameraTarget().x - x)).to.be.greaterThan(
          0.01
        );
      });
    });
    cy.get('[data-testid="model-preview-reset"]').click();
    cy.get('@initialRadius').then(radius => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.getCameraOrbit().theta).to.be.closeTo(0, 0.001);
        expect(viewer.getCameraOrbit().radius).to.be.closeTo(radius, 0.001);
        expect(viewer.getCameraTarget().x).to.be.closeTo(0, 0.001);
      });
    });
  });

  it('keeps download and retry available after a failed load', () => {
    cy.intercept(modelRequest, { statusCode: 404 }).as('missingModel');
    visitDocument();
    openModel();
    cy.wait('@missingModel', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'error'
    );
    cy.get('[data-testid="model-preview"]')
      .find('[role="alert"]')
      .should('be.visible');
    cy.get('[data-testid="model-preview-start"]').should('have.text', 'Retry');
    cy.get(
      '[data-testid="lightbox-actions"] button[aria-label="Download"]'
    ).should('be.visible');
    cy.intercept(modelRequest, modelResponse);
    cy.get('[data-testid="model-preview-start"]').click();
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
  });

  it('loads the lighter model on demand and preserves fullscreen across quality changes', () => {
    interceptDocumentWithPreview();
    cy.intercept(modelRequest, modelResponse).as('original');
    cy.intercept(previewRequest, { statusCode: 404 }).as('previewFailure');
    visitDocument();
    cy.get('@original.all').should('have.length', 0);
    cy.get('@previewFailure.all').should('have.length', 0);
    cy.get('[data-testid="model-preview-original"]').should('not.exist');
    openModel();
    cy.wait('@previewFailure', { requestTimeout: 30000 })
      .its('request.url')
      .should('eq', previewUrl);
    cy.get(viewerSelector).should('not.exist');
    cy.get('[data-testid="model-preview-original"]').should('not.exist');
    cy.get('@original.all').should('have.length', 0);
    cy.contains('a', 'cave-scan.glb').should('have.attr', 'href', modelUrl);
    cy.intercept(previewRequest, modelResponse).as('previewRetry');
    cy.get('[data-testid="model-preview-start"]')
      .should('have.text', 'Retry')
      .click();
    cy.wait('@previewRetry')
      .its('request.url')
      .should('include', previewUrl)
      .as('workingPreviewUrl');
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get('@original.all').should('have.length', 0);

    cy.get('[data-testid="model-preview-frame"]').should(([frame]) => {
      const stage = frame.closest('[data-testid="lightbox-stage"]');
      expect(frame.getBoundingClientRect().height).to.equal(
        stage.getBoundingClientRect().height
      );
      expect(frame.getBoundingClientRect().width).to.equal(
        stage.getBoundingClientRect().width
      );
    });
    stubFullscreen();
    cy.get('[data-testid="lightbox-fullscreen"]').click();
    cy.get('@requestFullscreen').should('have.been.calledOnce');
    cy.get('[data-testid="model-preview-controls"]')
      .find('[data-testid="model-preview-original"]')
      .should('have.attr', 'aria-label', 'View original in 3D')
      .click();
    cy.wait('@original').its('request.url').should('eq', modelUrl);
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get(viewerSelector).should(([viewer]) => {
      expect(viewer.src).to.equal(modelUrl);
    });
    cy.get('[data-testid="lightbox-fullscreen"]').should(
      'have.attr',
      'aria-label',
      'Exit full screen'
    );
    cy.get('[data-testid="model-preview-controls"]')
      .find('[data-testid="model-preview-original"]')
      .should('have.attr', 'aria-label', 'Preview')
      .and('have.css', 'color', 'rgb(255, 255, 255)')
      .click();
    cy.get('@workingPreviewUrl').then(url => {
      cy.get(viewerSelector).should(([viewer]) => {
        expect(viewer.src).to.equal(url);
      });
    });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get('[data-testid="model-preview-original"]').should(
      'have.attr',
      'aria-label',
      'View original in 3D'
    );
    cy.get('@exitFullscreen').should('not.have.been.called');
    cy.get('[role="dialog"] button[aria-label="Close"]').click();
    cy.get('@exitFullscreen').should('have.been.calledOnce');
    cy.get(viewerSelector).should('not.exist');
    cy.get('[data-testid="model-thumbnail-badge"]').should('be.visible');
    cy.get('[data-testid="model-preview-original"]').should('not.exist');
  });

  it('releases the previous viewer when another GLB is opened', () => {
    const secondModelUrl = 'https://models.example.org/documents/object.GLB';
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      {
        body: {
          ...document,
          files: [
            {
              ...modelFile
            },
            {
              fileName: 'second-scan.GLB',
              completePath: secondModelUrl,
              modelPreviewUrl: secondModelUrl,
              thumbnails: null
            }
          ]
        }
      }
    );
    cy.intercept(modelRequest, modelResponse).as('firstModel');
    cy.intercept(secondModelUrl, modelResponse).as('secondModel');
    visitDocument();
    cy.get('[data-testid="model-thumbnail-badge"]').should('have.length', 2);
    cy.contains('a', 'cave-scan.glb').should('be.visible');
    cy.contains('a', 'second-scan.GLB').should('be.visible');
    openModel();
    cy.wait('@firstModel', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    stubFullscreen();
    cy.get('[data-testid="lightbox-fullscreen"]').click();
    cy.get('[aria-label="Next media"]').click();
    cy.get(viewerSelector).should('not.exist');
    cy.get('@secondModel.all').should('have.length', 0);
    cy.get('[data-testid="model-preview-start"]').click();
    cy.wait('@secondModel');
    cy.get('[data-testid="lightbox-fullscreen"]').should(
      'have.attr',
      'aria-label',
      'Exit full screen'
    );
    cy.get('@exitFullscreen').should('not.have.been.called');
    cy.get(viewerSelector).should(viewers => {
      expect(viewers).to.have.length(1);
      expect(viewers[0].src).to.equal(secondModelUrl);
    });
  });

  it('shares fullscreen with a panorama and leaves the dialog open on the first Escape', () => {
    const panorama = {
      fileName: 'sphere.jpg',
      completePath: '/panorama-tests/sphere.jpg',
      isPanorama: true
    };
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      { body: { ...document, files: [modelFile, panorama] } }
    );
    cy.intercept(modelRequest, modelResponse);
    cy.intercept(panorama.completePath, {
      fixture: 'panorama-preview.jpg,null',
      headers: { 'content-type': 'image/jpeg' }
    });
    visitDocument();
    openModel();
    cy.get('[data-testid="model-preview-controls"]', { timeout: 30000 }).should(
      'be.visible'
    );
    stubFullscreen();
    cy.get('[data-testid="lightbox-fullscreen"]').click();
    cy.get('[aria-label="Next media"]').click();
    cy.get('[data-testid="panorama-preview-controls"]', {
      timeout: 30000
    }).should('be.visible');
    cy.get('[data-testid="lightbox-actions"]')
      .find('[data-testid="lightbox-fullscreen"]')
      .should('have.attr', 'aria-label', 'Exit full screen');
    cy.get('@exitFullscreen').should('not.have.been.called');
    cy.get('[role="dialog"]').trigger('keydown', { key: 'Escape' });
    cy.get('@exitFullscreen').should('have.been.calledOnce');
    cy.get('[data-testid="lightbox-fullscreen"]').should(
      'have.attr',
      'aria-label',
      'Full screen'
    );
    cy.get('[role="dialog"]').trigger('keydown', { key: 'Escape' });
    cy.get('[role="dialog"]').should('not.exist');
  });

  it('does not inject a model into documents with only other attachments', () => {
    const gltfUrl = 'https://models.example.org/documents/source.gltf';
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      {
        body: {
          ...document,
          files: [
            {
              fileName: 'source.gltf',
              completePath: gltfUrl,
              thumbnails: null
            },
            {
              fileName: 'survey.th',
              completePath: 'https://models.example.org/survey.th'
            }
          ]
        }
      }
    );
    visitDocument();
    cy.contains('h1', 'Cave scan').should('be.visible');
    cy.get('[data-testid="model-preview"]').should('not.exist');
    cy.contains('a', 'source.gltf').should('have.attr', 'href', gltfUrl);
    cy.contains('a', 'survey.th').should('be.visible');
  });

  it('opens a dataset GLB without a generated thumbnail', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      {
        body: {
          ...document,
          type: 'Dataset',
          files: [{ ...modelFile, thumbnails: null, modelPreviewUrl: null }]
        }
      }
    );
    cy.intercept(modelRequest, modelResponse).as('modelFile');
    visitDocument();
    cy.get('[data-testid="model-thumbnail-badge"]').should('be.visible');
    cy.get('img[alt="cave-scan.glb"]').should('not.exist');
    cy.get('@modelFile.all').should('have.length', 0);
    cy.contains('a', 'cave-scan.glb')
      .should('have.attr', 'href', modelUrl)
      .and('have.attr', 'target', '_blank');
    openModel();
    cy.get('[data-testid="model-preview-original"]').should('not.exist');
    cy.contains('The original uses more memory').should('be.visible');
    cy.get('@modelFile.all').should('have.length', 0);
    cy.get('[data-testid="model-preview-start"]')
      .should('have.text', 'View in 3D')
      .click();
    cy.wait('@modelFile', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
  });

  it('keeps the viewer usable when the browser rejects fullscreen', () => {
    cy.intercept(modelRequest, modelResponse).as('modelFile');
    visitDocument();
    openModel();
    cy.wait('@modelFile', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get('[data-testid="lightbox-stage"]').then(([frame]) => {
      cy.stub(frame, 'requestFullscreen')
        .rejects(new TypeError('Fullscreen request denied'))
        .as('requestFullscreen');
    });
    cy.get('[data-testid="lightbox-fullscreen"]').click();
    cy.get('@requestFullscreen').should('have.been.calledOnce');
    cy.get('[data-testid="lightbox-fullscreen"]').should('not.exist');
    cy.get('[data-testid="model-preview"]').should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.get('[data-testid="model-preview-zoom-in"]').should('be.enabled');
    cy.contains('a', 'cave-scan.glb')
      .should('have.attr', 'href', modelUrl)
      .and('have.attr', 'target', '_blank');
  });

  it('keeps the scene clear on short landscape screens without native fullscreen', () => {
    cy.viewport(740, 360);
    cy.intercept(modelRequest, modelResponse);
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      {
        body: {
          ...document,
          description: 'Survey of the main passage',
          files: [
            modelFile,
            { fileName: 'other.glb', completePath: '/other.glb' }
          ]
        }
      }
    );
    visitDocument(win => {
      Object.defineProperty(win.document, 'fullscreenEnabled', {
        value: false
      });
    });
    openModel();
    cy.get('[data-testid="model-preview-controls"]', { timeout: 30000 }).should(
      ([controls]) => {
        expect(controls.getBoundingClientRect().top).to.be.greaterThan(180);
      }
    );
    cy.get('[data-testid="lightbox-fullscreen"]').should('not.exist');
    cy.get('[aria-label="Next media"]').should('be.visible');
    cy.get('[data-testid="lightbox-caption"]').should('not.be.visible');
    cy.get('[data-testid="lightbox-caption-toggle"]').click();
    cy.get('[data-testid="lightbox-caption"]')
      .should('be.visible')
      .and('contain.text', 'Survey of the main passage');
    cy.get('[data-testid="model-preview-controls"]').should(([controls]) => {
      const caption = controls.ownerDocument.querySelector(
        '[data-testid="lightbox-caption"]'
      );
      expect(controls.getBoundingClientRect().bottom).to.be.lessThan(
        caption.getBoundingClientRect().top
      );
    });
  });

  it('keeps icon tooltips, long press and fullscreen controls usable on mobile', () => {
    cy.viewport(320, 640);
    interceptDocumentWithPreview();
    cy.intercept(previewRequest, modelResponse).as('modelFile');
    visitDocument();
    cy.get('[data-testid="model-preview-controls"]').should('not.exist');
    openModel();
    cy.wait('@modelFile', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    stubFullscreen();
    cy.get('[data-testid="model-preview-zoom-in"]').trigger('touchstart', {
      touches: [{ clientX: 200, clientY: 400 }],
      changedTouches: [{ clientX: 200, clientY: 400 }]
    });
    cy.contains('[role="tooltip"]', 'Zoom in').should('be.visible');
    cy.get('[data-testid="model-preview-zoom-in"]').trigger('touchend', {
      touches: [],
      changedTouches: [{ clientX: 200, clientY: 400 }]
    });
    cy.get('[data-testid="lightbox-fullscreen"]').click();
    cy.get('@requestFullscreen').should('have.been.calledOnce');
    cy.document().should(doc => {
      expect(doc.fullscreenElement, 'active fullscreen frame').to.equal(
        doc.querySelector('[data-testid="lightbox-stage"]')
      );
    });
    cy.get('[data-testid="lightbox-fullscreen"]')
      .should('have.attr', 'aria-label', 'Exit full screen')
      .click();
    cy.get('@exitFullscreen').should('have.been.calledOnce');
    cy.document().should(doc => expect(doc.fullscreenElement).to.eq(null));
    cy.get('[data-testid="model-preview-controls"]').should(([controls]) => {
      const frame = controls.parentElement.getBoundingClientRect();
      const bounds = controls.getBoundingClientRect();
      expect(bounds.left).to.be.greaterThan(frame.left);
      expect(bounds.right).to.be.lessThan(frame.right);
      const buttons = controls.querySelectorAll('button');
      expect(buttons).to.have.length(5);
      expect(buttons[4].dataset.testid).to.equal('model-preview-original');
      buttons.forEach(button => {
        const { width, height } = button.getBoundingClientRect();
        expect(width).to.be.at.least(44);
        expect(height).to.be.at.least(44);
      });
    });
  });

  it('restores the poster and keeps the document usable after WebGL context loss', () => {
    let getContext;
    cy.intercept(modelRequest, modelResponse).as('modelFile');
    visitDocument(win => {
      getContext = cy.spy(win.HTMLCanvasElement.prototype, 'getContext');
    });
    openModel();
    cy.wait('@modelFile', { requestTimeout: 30000 });
    cy.get('[data-testid="model-preview"]', { timeout: 30000 }).should(
      'have.attr',
      'data-status',
      'ready'
    );
    cy.then(() => {
      // Some headless browsers never attach the renderer canvas to the DOM.
      const request = getContext
        .getCalls()
        .find(
          ({ thisValue, args }) =>
            thisValue.id === 'webgl-canvas' && args[0] === 'webgl2'
        );
      expect(request, 'model-viewer WebGL context request').not.to.equal(
        undefined
      );
      const extension = request.returnValue?.getExtension('WEBGL_lose_context');
      if (extension) {
        extension.loseContext();
      } else {
        request.thisValue.dispatchEvent(
          new Event('webglcontextlost', { cancelable: true })
        );
      }
    });
    cy.get(viewerSelector).should('not.exist');
    cy.get('[data-testid="model-preview"]')
      .find('[role="alert"]')
      .should('contain.text', 'Your browser lost access to 3D graphics.');
    cy.get('[data-testid="model-preview-poster"]').should('be.visible');
    cy.contains('a', 'cave-scan.glb').should('have.attr', 'href', modelUrl);
    cy.get('@modelFile.all').should('have.length', 1);
  });
});
