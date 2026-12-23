const video = {
  fileName: 'cave.mp4',
  completePath: 'https://videos.example.org/cave.mp4'
};
const playableVideo = {
  fileName: 'playable.webm',
  completePath: '/video-tests/playable.webm'
};
const archiveFiles = ['avi', 'mpeg'].map(extension => ({
  fileName: `archive.${extension}`,
  completePath: `/archive.${extension}`,
  thumbnails:
    extension === 'avi' ? { small: '/video-tests/archive-poster.webp' } : null
}));
const mediaDocument = {
  id: 1,
  title: 'Cave media',
  type: 'Moving Image',
  isValidated: true,
  files: [
    video,
    { fileName: 'plan.png', completePath: '/video-tests/plan.png' },
    playableVideo,
    ...archiveFiles
  ]
};

describe('Entrance mixed media gallery', () => {
  beforeEach(() => {
    cy.disableServiceWorker();
    cy.mockApiCatchAll();
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/entrances/42' },
      {
        body: {
          id: 42,
          name: 'Test entrance',
          isDeleted: false,
          documents: [mediaDocument],
          massifs: [],
          locations: [],
          descriptions: [],
          riggings: [],
          histories: [],
          comments: []
        }
      }
    );
    ['/video-tests/plan.png', '/video-tests/archive-poster.webp'].forEach(
      url => {
        cy.intercept(url, {
          headers: { 'content-type': 'image/svg+xml' },
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32"><rect width="64" height="32" fill="white"/></svg>'
        });
      }
    );
    cy.intercept(video.completePath, { statusCode: 415, body: '' }).as('video');
    cy.intercept('/archive.avi', { statusCode: 415, body: '' }).as('avi');
    cy.intercept('/archive.mpeg', { statusCode: 415, body: '' }).as('mpeg');
    cy.intercept('/video-tests/playable.webm', {
      headers: { 'content-type': 'video/webm', 'cache-control': 'no-store' },
      fixture: 'media-preview.webm,null'
    }).as('playableVideo');
  });

  [1280, 390].forEach(width => {
    it(`opens a video on demand with an accessible fallback at ${width}px`, () => {
      cy.viewport(width, 900);
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('[aria-label="Play video: cave.mp4"]', {
        timeout: 30000
      }).scrollIntoView();
      cy.get('[aria-label="Play video: cave.mp4"]').should('be.visible');
      archiveFiles.forEach(({ fileName }) => {
        cy.get(`[aria-label="Play video: ${fileName}"]`).should('exist');
      });
      cy.get('[aria-label="Play video: archive.avi"] img').should(
        'have.attr',
        'src',
        '/video-tests/archive-poster.webp'
      );
      cy.get('[aria-label="Play video: archive.mpeg"] img').should('not.exist');
      cy.get('@avi.all').should('have.length', 0);
      cy.get('@mpeg.all').should('have.length', 0);
      cy.get('@video.all').should('have.length', 0);
      cy.get('[data-testid="video-preview"]').should('not.exist');
      cy.get('[aria-label="Play video: cave.mp4"]').click();
      cy.wait('@video');
      cy.contains('This video cannot be played in your browser.').should(
        'be.visible'
      );
      cy.contains('a', 'Open the original file').should(
        'have.attr',
        'href',
        video.completePath
      );
      cy.get('[aria-label="Next media"]').click();
      cy.get('[data-testid="lightbox-image"]').should('be.visible');
      cy.get('[aria-label="Close"]').focus();
      cy.get('[aria-label="Close"]').type('{esc}');
      cy.get('[role="dialog"][aria-label="plan.png"]').should('not.exist');
      cy.get('[aria-label="Play video: cave.mp4"]').should('have.focus');
    });

    it(`plays a video on direct selection and pauses it on navigation at ${width}px`, () => {
      let activeVideo;
      cy.viewport(width, 900);
      cy.visit('/entrances/42?tab=documents', {
        onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
      });
      cy.get('[aria-label="Play video: playable.webm"]', {
        timeout: 30000
      }).scrollIntoView();
      cy.get('@playableVideo.all').should('have.length', 0);
      cy.get('[aria-label="Play video: playable.webm"]').click();
      cy.wait('@playableVideo');
      cy.get('[data-testid="video-preview"]')
        .as('activeVideo')
        .should(([element]) => {
          expect(element.currentTime).to.be.greaterThan(0);
          expect(element.paused).to.equal(false);
          expect(element.muted).to.equal(false);
          expect(element.controls).to.equal(true);
        });
      if (width === 390) {
        cy.get('[aria-label="Previous media"]').should(([button]) => {
          const player = button.ownerDocument.querySelector(
            '[data-testid="video-preview"]'
          );
          expect(button.getBoundingClientRect().top).to.be.at.least(
            player.getBoundingClientRect().bottom
          );
        });
      }
      cy.viewport(900, 390);
      // Wait for the wide layout before measuring the caption and player.
      cy.get('[aria-label="Previous media"]').should(([button]) => {
        const player = button.ownerDocument.querySelector(
          '[data-testid="video-preview"]'
        );
        expect(button.getBoundingClientRect().right).to.be.at.most(
          player.getBoundingClientRect().left
        );
      });
      let captionHeight;
      let stageHeight;
      let playerHeight;
      cy.get('[data-testid="lightbox-caption"]').then(([caption]) => {
        captionHeight = caption.getBoundingClientRect().height;
      });
      cy.get('[data-testid="lightbox-video-stage"]').then(([stage]) => {
        stageHeight = stage.getBoundingClientRect().height;
        const player = stage.querySelector('video');
        playerHeight = player.getBoundingClientRect().height;
        const caption = stage.parentElement.querySelector(
          '[data-testid="lightbox-caption"]'
        );
        expect(player.getBoundingClientRect().bottom).to.be.at.most(
          caption.getBoundingClientRect().top
        );
        expect(stage.getBoundingClientRect().bottom).to.be.closeTo(
          caption.getBoundingClientRect().top,
          1
        );
      });
      cy.get('[aria-label="Hide media caption"]').click();
      cy.get('[data-testid="lightbox-caption"]').should('not.be.visible');
      cy.get('[data-testid="lightbox-video-stage"]').should(([stage]) => {
        expect(stage.getBoundingClientRect().height).to.be.greaterThan(
          stageHeight
        );
        expect(
          stage.getBoundingClientRect().height - stageHeight
        ).to.be.lessThan(captionHeight + 1);
        expect(
          stage.querySelector('video').getBoundingClientRect().height
        ).to.be.greaterThan(playerHeight);
      });
      cy.get('[aria-label="Show media caption"]').click();
      cy.get('[data-testid="lightbox-video-stage"]').should(([stage]) => {
        expect(stage.getBoundingClientRect().height).to.be.closeTo(
          stageHeight,
          1
        );
      });
      cy.get('@activeVideo').then(([element]) => {
        activeVideo = element;
      });
      cy.get('[aria-label="Previous media"]').click();
      cy.get('[data-testid="lightbox-image"]').should('be.visible');
      cy.then(() => {
        expect(activeVideo.paused).to.equal(true);
        expect(activeVideo.hasAttribute('src')).to.equal(false);
      });
      cy.get('[aria-label="Next media"]').click();
      cy.get('[data-testid="video-preview"]').should(([element]) => {
        expect(element.readyState).to.be.at.least(element.HAVE_METADATA);
        expect(element.paused).to.equal(true);
        expect(element.currentTime).to.equal(0);
      });
      cy.get('[aria-label="Close"]').click();
      cy.get('[aria-label="Play video: playable.webm"]').should('have.focus');
    });
  });

  it('loads legacy formats on request and keeps original access on the document', () => {
    cy.intercept(
      { method: 'GET', pathname: '/api/v1/documents/1' },
      { body: mediaDocument }
    );
    cy.visit('/entrances/42?tab=documents', {
      onBeforeLoad: win => win.localStorage.setItem('selectedLanguage', 'en')
    });
    cy.get('[aria-label="Play video: cave.mp4"]', { timeout: 30000 }).click();
    cy.contains('[data-testid="lightbox-caption"] a', mediaDocument.title)
      .should('have.attr', 'href', '/ui/documents/1')
      .click();
    cy.location('pathname').should('eq', '/ui/documents/1');
    archiveFiles.forEach(({ fileName, completePath }) => {
      cy.contains('a', fileName).should('have.attr', 'href', completePath);
      cy.get(`[aria-label="Play video: ${fileName}"]`).should('exist');
    });
    cy.get('@avi.all').should('have.length', 0);
    cy.get('@mpeg.all').should('have.length', 0);
    cy.get('[data-testid="video-preview"]').should('not.exist');
    cy.get('[aria-label="Play video: archive.avi"]').click();
    cy.wait('@avi');
    cy.contains('This video cannot be played in your browser.').should(
      'be.visible'
    );
    cy.contains('a', 'Open the original file').should(
      'have.attr',
      'href',
      '/archive.avi'
    );
    cy.get('[role="dialog"] [aria-label="Download"]').should('be.visible');
    cy.get('[aria-label="Previous media"]').click();
    cy.get('[data-testid="video-preview"]').should(
      'have.attr',
      'src',
      playableVideo.completePath
    );
    cy.get('[aria-label="Previous media"]').click();
    cy.get('[data-testid="lightbox-image"]').should('be.visible');
    cy.get('[data-testid="video-preview"]').should('not.exist');
  });
});
