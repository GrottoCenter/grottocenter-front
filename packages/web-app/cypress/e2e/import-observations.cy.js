/**
 * End-to-end tests for the Import Observations CSV Wizard.
 *
 * Validates: Requirements 1.1, 12.2, 13.5, 13.6, 16.1, 16.2, 18.3, 19.1
 */

import {
  mockDeviceApis,
  mockDeviceApisWithConfigs,
  mockLicensesApi,
  mockObservationsImportApi,
  mockCaverApis,
  mockCaveApis
} from '../support/mocks';

const IMPORT_URL = '/observations/import';
const OBSERVATION_FILE_SELECTOR = '[data-testid="observation-file-selector"]';

const selectObservationsFile = () =>
  cy
    .get(OBSERVATION_FILE_SELECTOR)
    .find('input[type="file"]')
    .selectFile('cypress/fixtures/sample-observations.csv', { force: true });

describe('Import Observations Wizard', () => {
  describe('Unauthenticated user', () => {
    it('shows authentication error when navigating to import page', () => {
      // Requirement 16.1, 16.2: PrivateRoute protects the import page.
      // The "Happy path" sibling block already mocks the API in its own
      // beforeEach; this block hit production because the bootstrap fetches
      // on page load ran before the auth guard redirected (issue #1554).
      cy.mockApiCatchAll();
      cy.visit(IMPORT_URL);

      // The wizard should not render — auth guard blocks access
      cy.get('[data-testid="start-over-button"]').should('not.exist');
      cy.get('[data-testid="next-button"]').should('not.exist');
      // An alert should be visible indicating auth is required
      cy.get('[data-testid="auth-error-alert"]').should('be.visible');
    });
  });

  describe('Happy path (authenticated)', () => {
    beforeEach(() => {
      cy.mockApiCatchAll();
      cy.intercept('GET', '**/api/v1/points?*', { points: [], total: 0 });
      mockDeviceApis();
      mockLicensesApi();
      mockObservationsImportApi();
      mockCaverApis();

      cy.visitAuthenticated(IMPORT_URL);
      cy.checkPageLoaded();
    });

    it('rejects a batch of files and still accepts a subsequent single file', () => {
      cy.fixture('sample-observations.csv').then(contents => {
        const csv = Cypress.Buffer.from(contents);
        cy.get(OBSERVATION_FILE_SELECTOR)
          .find('[data-testid="file-dropzone"]')
          .selectFile(
            [
              { contents: csv, fileName: 'first.csv', mimeType: 'text/csv' },
              { contents: csv, fileName: 'second.csv', mimeType: 'text/csv' }
            ],
            { action: 'drag-drop' }
          );
      });

      cy.contains(
        '[role="alert"]',
        'Only .csv, .tsv, or .txt files are accepted.'
      ).should('be.visible');
      cy.get('[data-testid="file-info"]').should('not.exist');
      cy.get('[data-testid="file-preview-table"]').should('not.exist');
      cy.get('[data-testid="next-button"]').should('be.disabled');

      selectObservationsFile();
      cy.get('[data-testid="file-preview-table"]').should('be.visible');
      cy.get('[data-testid="next-button"]').should('not.be.disabled');
    });

    it('completes full wizard flow, exports profile, and redirects to document page', () => {
      // Requirement 1.1: Wizard is accessible
      // Step 0: Upload
      selectObservationsFile();

      // Verify file info appears
      cy.get(OBSERVATION_FILE_SELECTOR).should(
        'contain',
        'sample-observations.csv'
      );
      cy.get('[data-testid="file-info"]').should('be.visible');

      // Verify preview table renders
      cy.get('[data-testid="file-preview-table"]').should('exist');

      // Click Next to go to Device & Sensors step
      cy.get('[data-testid="next-button"]').click();

      // Step 1: Device & Sensors
      cy.get('[data-testid="device-sensors-step"]').should('be.visible');

      // Search for a device
      cy.get('[data-testid="device-search-input"]').type('TinyTag');
      cy.wait('@searchDevices');

      // Select the device from results
      cy.get('[data-testid="device-search-popper"]').within(() => {
        cy.contains('TinyTag Plus 2').click();
      });

      // Wait for device details to load (triggers fetchSensorConfigs)
      cy.wait('@getDevice');

      // Sensor config form should now be visible
      cy.get('[data-testid="sensor-config-form"]').should('be.visible');

      // Select a quantity kind (Temperature)
      cy.get('[data-testid="sensor-config-quantity-kind"]').click();
      cy.get('[data-testid="sensor-config-quantity-kind-menu"]').within(() => {
        cy.get('[role="option"][data-value="1"]').click();
      });

      // Unit is auto-selected; submit the sensor config
      cy.get('[data-testid="sensor-config-submit"]').click();
      cy.wait('@createSensorConfig');

      // Click Next to go to Map Columns step
      cy.get('[data-testid="next-button"]').click();

      // Step 2: Map Columns
      cy.get('[data-testid="map-columns-step"]').should('be.visible');

      // Assign first column as timestamp
      cy.get('[data-testid="role-select-0"]').click();
      cy.get('[data-testid="role-menu-0"]')
        .find('[data-value="timestamp"]')
        .click();

      // Configure timestamp type
      cy.get('[data-testid="timestamp-type-select-0"]').click();
      cy.get('[data-testid="timestamp-type-menu-0"]')
        .find('[data-value="datetime"]')
        .click();

      // Type the format string directly
      cy.get('[data-testid="format-input"]')
        .find('input')
        .type('YYYY-MM-DD HH:mm:ss');

      // Wait for validation to pass
      cy.get('[data-testid="validation-indicator-valid"]').should('exist');

      // Assign second column as measurement
      cy.get('[data-testid="role-select-1"]').click();
      cy.get('[data-testid="role-menu-1"]')
        .find('[data-value="measurement"]')
        .click();

      // Link measurement column to sensor config
      cy.get('[data-testid="sensor-config-select-1"]').click();
      cy.get('[data-testid="sensor-config-menu-1"]').within(() => {
        cy.get('[role="option"]').last().click();
      });

      // Click Next to go to Validate step
      cy.get('[data-testid="next-button"]').click();

      // Step 3: Validate
      cy.get('[data-testid="validate-step"]').should('be.visible');

      // Wait for validation to complete — no blocking errors expected
      cy.get('[data-testid="next-button"]').should('not.be.disabled');

      // Click Next to go to Context step
      cy.get('[data-testid="next-button"]').click();

      // Step 4: Context
      cy.get('[data-testid="context-step"]').should('be.visible');

      cy.get(
        '[data-testid="location-mode-radio"] input[value="newPoint"]'
      ).check();
      cy.get('[data-testid="next-button"]').should('be.enabled').click();
      cy.get('[data-testid="point-label"] input')
        .should('be.focused')
        .and('have.attr', 'aria-invalid', 'true');
      cy.get('[aria-labelledby="point-type"]').should(
        'have.attr',
        'aria-invalid',
        'true'
      );
      cy.get('[data-testid="point-label"] input').type('Salle du Chaos - T1');
      cy.get('[data-testid="toggle-point-description"]')
        .should('have.attr', 'aria-expanded', 'false')
        .click();
      cy.get(
        '[data-testid="point-description-input"] textarea[name="description"]'
      ).type('**Station**');
      cy.get('[data-testid="context-step"] input[value="false"]').check();
      cy.get(
        '[data-testid="location-mode-radio"] input[value="caveOnly"]'
      ).check();
      cy.get(
        '[data-testid="location-mode-radio"] input[value="newPoint"]'
      ).check();
      cy.get('[data-testid="point-label"] input').should(
        'have.value',
        'Salle du Chaos - T1'
      );

      cy.get(
        '[data-testid="point-description-input"] textarea[name="description"]'
      )
        .should('be.visible')
        .and('have.value', '**Station**');
      cy.get('[data-testid="next-button"]').click();
      cy.get('input[name="latitude"]').should('be.focused');
      cy.get('input[name="longitude"]').should(
        'have.attr',
        'aria-invalid',
        'true'
      );
      cy.get('[data-testid="context-step"]').within(() => {
        cy.get('label')
          .contains('Latitude')
          .parent()
          .find('input')
          .type('43.123');
        cy.get('label')
          .contains('Longitude')
          .parent()
          .find('input')
          .type('2.987');
      });

      // Only people can be credited on an observation.
      cy.intercept('POST', '**/api/v1/search', request => {
        if (request.body.query === 'Jane Doe') request.alias = 'authorSearch';
        request.reply({ body: { results: [] } });
      });
      cy.intercept('POST', '**/api/v1/cavers', {
        body: { id: 43, nickname: 'Jane Doe', type: 'AUTHOR' }
      }).as('createAuthor');
      cy.get('[data-testid="observation-authors"] input').type('Jane Doe');
      cy.wait('@authorSearch')
        .its('request.body.entities')
        .should('deep.equal', ['persons']);
      cy.get('[data-testid="create-author-organization-search-button"]').should(
        'not.exist'
      );
      cy.get('[data-testid="create-author-search-button"]').click();
      cy.get('[data-testid="related-entity-dialog"]').within(() => {
        cy.get('[name="surname"]').should('have.value', 'Jane Doe').clear();
        cy.get('[name="surname"]').type('Doe');
        cy.get('[name="name"]').type('Jane{enter}');
      });
      cy.wait('@createAuthor');
      cy.get('[data-testid="observation-authors"]').should(
        'contain.text',
        'Jane Doe'
      );
      cy.get('[data-testid="observation-authors"] input').should('have.focus');

      // Select license
      cy.get('[data-testid="license-select"]').click();
      cy.get('[data-testid="license-menu"]').within(() => {
        cy.get('[role="option"]').first().click();
      });

      // Click Next to go to Submit step
      cy.get('[data-testid="next-button"]').click();

      // Step 5: Submit
      cy.get('[data-testid="submit-step"]').should('be.visible');

      // Verify summary shows expected values
      cy.get('[data-testid="summary-file-name"]').should(
        'contain',
        'sample-observations.csv'
      );
      cy.get('[data-testid="summary-point-label"]').should(
        'contain',
        'Salle du Chaos - T1'
      );

      cy.get('[data-testid="export-profile-button"]').should('not.exist');
      cy.get('[data-testid="submit-button"]').click();
      cy.wait('@submitImport');
      cy.get('[data-testid="submit-button"]').should('not.exist');
      cy.get('[data-testid="summary-point-label"]').should(
        'contain.text',
        'Salle du Chaos - T1 #8'
      );
      cy.get('[data-testid="export-profile-button"]').click();
      const downloadsFolder = Cypress.config('downloadsFolder');
      cy.readFile(
        `${downloadsFolder}/SalleduChaos-T1_profile.json`,
        null
      ).should(contents => {
        const profile = JSON.parse(contents.toString('utf8'));
        expect(profile.authorIds).to.include(43);
        expect(profile.pointId).to.equal(8);
        expect(profile).not.to.have.any.keys(
          'pointLabel',
          'newPoint',
          'caveId',
          'association',
          'entranceId',
          'networkId',
          'latitude',
          'longitude'
        );
      });
      cy.get('[data-testid="open-document"]').click();

      // Requirement 19.1: Redirect to document page
      cy.url().should('include', '/ui/documents/123');
    });
  });

  describe('Start over resets wizard', () => {
    beforeEach(() => {
      cy.mockApiCatchAll();
      cy.visitAuthenticated(IMPORT_URL);
      cy.checkPageLoaded();
    });

    it('resets the wizard to step 0 when "Start over" is clicked', () => {
      // Requirement 18.3: Start over resets wizard state

      // Upload a file to get past step 0
      selectObservationsFile();

      // Verify we have file loaded
      cy.get('[data-testid="file-info"]').should('exist');

      // Click Start Over
      cy.get('[data-testid="start-over-button"]').click();

      // Wizard should be back at step 0 with no file loaded
      cy.get(OBSERVATION_FILE_SELECTOR).should('be.visible');
      cy.get('[data-testid="file-info"]').should('not.exist');

      // Back button should be disabled (step 0)
      cy.get('[data-testid="back-button"]').should('be.disabled');
    });
  });

  describe('Profile import and submit', () => {
    beforeEach(() => {
      cy.mockApiCatchAll();
      mockDeviceApisWithConfigs();
      mockLicensesApi();
      mockObservationsImportApi();
      mockCaverApis();
      mockCaveApis();

      cy.visitAuthenticated(IMPORT_URL);
      cy.checkPageLoaded();
    });

    const openContext = overrides => {
      selectObservationsFile();
      cy.get('[data-testid="file-info"]').should('exist');
      cy.fixture('test-profile.json').then(profile => {
        cy.get('[data-testid="profile-input"]').selectFile(
          {
            contents: {
              ...profile,
              caveId: undefined,
              pointLabel: null,
              ...overrides
            },
            fileName: 'profile.json',
            mimeType: 'application/json'
          },
          { force: true }
        );
      });
      cy.get('[data-testid="profile-file-info"]').should('exist');
      cy.get('[data-testid="next-button"]').click();
      cy.get('[data-testid="sensor-config-list"]').should('exist');
      cy.get('[data-testid="next-button"]').click();
      cy.get('[data-testid="validation-indicator-valid"]').should('exist');
      cy.get('[data-testid="next-button"]').click();
      cy.get('[data-testid="validate-step"]').should('be.visible');

      // The navigation click must finish without submitting the newly mounted form.
      cy.document().then(doc => {
        doc.addEventListener('submit', cy.spy().as('contextSubmit'), true);
      });
      cy.get('[data-testid="next-button"]').should('be.enabled').click();
      cy.get('[data-testid="context-step"]').should('be.visible');
      cy.get('@contextSubmit').should('not.have.been.called');
    };

    it('shows no errors on entry and validates only when asked to continue', () => {
      openContext({ licenseId: null });
      cy.get('[data-testid="context-step"] [aria-invalid="true"]').should(
        'not.exist'
      );
      cy.get('[data-testid="next-button"]').click();
      cy.get('@contextSubmit').should('have.been.calledOnce');
      cy.get('[data-testid="existing-point-search"]').should('be.focused');
      cy.get('[data-testid="license-select"] [role="combobox"]').should(
        'have.attr',
        'aria-invalid',
        'true'
      );
    });

    it('resolves a legacy cave ID to its single entrance before confirmation', () => {
      openContext({ caveId: 42, licenseId: 1 });
      cy.get(
        '[data-testid="location-mode-radio"] input[value="caveOnly"]'
      ).should('be.checked');
      cy.get('[data-testid="next-button"]').click();
      cy.get('@contextSubmit').should('have.been.calledOnce');
      cy.get('[data-testid="summary-cave-id"]').should('contain.text', '#101');
    });

    it('preserves the network on a new underground point and handles reference errors inline', () => {
      openContext({
        newPoint: { label: 'Station', underground: true, networkId: 42 }
      });
      cy.get('[data-testid="next-button"]').click();
      cy.get('[data-testid="summary-cave-id"]').should('contain.text', '#42');
      cy.intercept('POST', '**/api/v1/observations/import', {
        statusCode: 400,
        body: {
          code: 'IMPORT_REFERENCE_ERROR',
          metadata: { details: [{ message: 'Network no longer eligible' }] }
        }
      }).as('invalidTarget');
      cy.get('[data-testid="submit-button"]').click();
      cy.wait('@invalidTarget');
      cy.contains('Network no longer eligible').should('be.visible');
      cy.get('[data-testid="back-button"]').click();
      cy.get('[data-testid="point-label"] input').should(
        'have.value',
        'Station'
      );
    });

    it('imports a profile, walks through all steps, and submits', () => {
      // Requirement 13.5: Profile import restores wizard state
      // Uses a static profile fixture with cave, authors, and device references

      // Step 0: Upload file
      selectObservationsFile();

      // Import the profile JSON (static fixture with cave + authors)
      cy.get('[data-testid="profile-input"]').selectFile(
        'cypress/fixtures/test-profile.json',
        { force: true }
      );

      // Verify wizard state is restored from profile
      cy.get('[data-testid="encoding-select"]').should('contain.text', 'UTF-8');
      cy.get('[data-testid="number-locale-select"]')
        .find('[role="combobox"]')
        .should('not.have.text', '');

      // Click Next to go to Device & Sensors step
      cy.get('[data-testid="next-button"]').click();

      // Step 1: Device & Sensors — device should be restored from profile
      cy.get('[data-testid="device-sensors-step"]').should('be.visible');
      cy.wait('@getDevice');

      // Sensor configs should be loaded from the restored device
      cy.get('[data-testid="sensor-config-list"]').should('exist');

      // Click Next to go to Map Columns step
      cy.get('[data-testid="next-button"]').click();

      // Step 2: Map Columns — mappings should be restored from profile
      cy.get('[data-testid="map-columns-step"]').should('be.visible');

      // Timestamp column should already be mapped
      cy.get('[data-testid="validation-indicator-valid"]').should('exist');

      // Click Next to go to Validate step
      cy.get('[data-testid="next-button"]').click();

      // Step 3: Validate
      cy.get('[data-testid="validate-step"]').should('be.visible');
      cy.get('[data-testid="next-button"]').should('not.be.disabled');

      const point = {
        id: 8,
        label: 'Salle du Chaos - T1',
        association: { type: 'entrance', id: 101, name: 'Grotte du Chaos' },
        underground: true
      };
      cy.intercept('GET', '**/api/v1/points?*', req => {
        expect(req.query.entranceId).to.equal('101');
        expect(req.query).not.to.have.property('caveId');
        req.reply({ points: [{ ...point, id: 7 }, point], total: 2 });
      }).as('searchPoints');
      cy.intercept('GET', '**/api/v1/points/8', point);
      // Click Next to go to Context step
      cy.get('[data-testid="next-button"]').click();

      // Step 4: Context — fields should be restored from profile
      cy.get('[data-testid="context-step"]').should('be.visible');

      cy.get(
        '[data-testid="location-mode-radio"] input[value="existingPoint"]'
      ).should('be.checked');
      cy.wait('@getCave');
      cy.wait('@getCaver');
      cy.get('[data-testid="existing-point-search"]').click();
      cy.wait('@searchPoints');
      cy.get('[data-testid="existing-point-search"]').should(
        'have.value',
        point.label
      );
      cy.get('[data-testid="existing-point-search"]').type('{esc}');
      cy.get('[data-testid="next-button"]').should('be.enabled').click();
      cy.get('[data-testid="existing-point-search"]')
        .should('be.focused')
        .and('have.attr', 'aria-invalid', 'true');
      cy.get('[data-testid="existing-point-search"]').type('{downarrow}');
      cy.get('[role="option"]').should('have.length', 2);
      cy.contains('[role="option"]', '#7').should('contain.text', point.label);
      cy.contains('[role="option"]', '#8').click();
      cy.get('[data-testid="change-point"]').should('have.focus').click();
      cy.get('[data-testid="existing-point-search"]')
        .should('have.focus')
        .type('{downarrow}{downarrow}{enter}');
      cy.get('a[href="/ui/points/8"]').should('have.attr', 'target', '_blank');

      // Click Next to go to Submit step
      cy.get('[data-testid="next-button"]').click();

      // Step 5: Submit
      cy.get('[data-testid="submit-step"]').should('be.visible');

      // Verify summary shows restored values
      cy.get('[data-testid="summary-point-label"]').should(
        'contain',
        'Salle du Chaos - T1 #8'
      );

      // Submit the import
      cy.get('[data-testid="submit-button"]').click();
      cy.wait('@submitImport');

      // Requirement 19.1: Redirect to document page
      cy.url().should('include', '/ui/documents/123');
    });
  });
});
