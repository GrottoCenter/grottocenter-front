const coordinateColumns = ['Latitude', 'Longitude', 'Altitude'];
// Export only the user's selected columns, in their displayed order.
const exportColumns = ['name', 'latitude', 'longitude', 'altitude'];
const results = [
  {
    id: 42,
    name: 'Public entrance',
    latitude: 45.123456789,
    longitude: -0.123456789,
    altitude: -120
  },
  { id: 43, name: 'Zero entrance', latitude: 0, longitude: 0, altitude: 0 },
  {
    id: 44,
    name: 'Sensitive entrance',
    isSensitive: true,
    latitude: null,
    longitude: null,
    altitude: 1800
  },
  { id: 45, name: 'Missing coordinates' }
];

const selectCoordinates = menuLabel => {
  cy.contains('button', menuLabel).click();
  coordinateColumns.forEach(label => {
    cy.contains('label', new RegExp(`^${label}$`))
      .find('input')
      .check();
  });
  cy.get('body').type('{esc}');
};

const cellUnder = (row, header) =>
  cy
    .contains('th', new RegExp(`^${header}$`))
    .invoke('index')
    .then(index => cy.contains('tr', row).find('td').eq(index));

const assertCsvRequest = () => {
  cy.wait('@export').then(({ request }) => {
    const body =
      typeof request.body === 'string'
        ? JSON.parse(request.body)
        : request.body;
    expect(body.entity).to.equal('entrances');
    expect(body.columns).to.deep.equal(exportColumns);
    expect(body.columnsName).to.deep.equal(['Name', ...coordinateColumns]);
  });
};

describe('Entrance coordinate columns', () => {
  beforeEach(() => {
    cy.mockApiCatchAll();
    cy.intercept('POST', '**/api/v1/advanced-search', {
      results,
      totalResults: results.length,
      totalEntities: results.length,
      page: 1
    }).as('search');
    // The CSV is produced by the API. This stub verifies the frontend's
    // selection contract; sensitive-data redaction needs backend coverage.
    cy.intercept('POST', '**/api/v1/advanced-search/export?format=csv', {
      statusCode: 200,
      headers: { 'content-type': 'text/csv' },
      body: 'Name,Latitude,Longitude,Altitude\n'
    }).as('export');
  });

  it('selects, remembers and exports coordinates from the desktop table', () => {
    cy.viewport(1280, 900);
    cy.visit('/entrances', {
      onBeforeLoad: win => {
        win.localStorage.setItem('entityTable_entrances_columns', '["name"]');
      }
    });
    cy.wait('@search');
    cy.contains('th', 'Latitude').should('not.exist');
    selectCoordinates('Change columns');

    cellUnder('Public entrance', 'Latitude').should(
      'have.text',
      '45.123456789'
    );
    cellUnder('Public entrance', 'Longitude').should(
      'have.text',
      '-0.123456789'
    );
    cellUnder('Public entrance', 'Altitude').should('have.text', '-120');
    cellUnder('Zero entrance', 'Latitude').should('have.text', '0');
    cellUnder('Zero entrance', 'Longitude').should('have.text', '0');
    cellUnder('Zero entrance', 'Altitude').should('have.text', '0');
    cellUnder('Sensitive entrance', 'Latitude').should('have.text', '-');
    cellUnder('Sensitive entrance', 'Longitude').should('have.text', '-');
    cellUnder('Sensitive entrance', 'Altitude').should('have.text', '1800');
    cellUnder('Missing coordinates', 'Latitude').should('have.text', '-');
    cellUnder('Missing coordinates', 'Longitude').should('have.text', '-');
    cellUnder('Missing coordinates', 'Altitude').should('have.text', '-');

    cy.reload();
    cy.wait('@search');
    coordinateColumns.forEach(label =>
      cy.contains('th', label).should('exist')
    );
    cy.contains('button', /^Export$/).click();
    cy.contains('[role="menuitem"]', /^CSV$/).click();
    assertCsvRequest();
  });

  it('shows and exports the same selected coordinates in mobile cards', () => {
    cy.viewport(390, 844);
    cy.visit('/entrances', {
      onBeforeLoad: win => {
        win.localStorage.setItem('entityTable_entrances_columns', '["name"]');
      }
    });
    cy.wait('@search');
    cy.get('[data-result-id]').should('be.visible');
    selectCoordinates('Data');

    cy.get('a[href="/ui/entrances/42"]')
      .closest('[data-result-id]')
      .should('contain.text', '45.123456789')
      .and('contain.text', '-0.123456789')
      .and('contain.text', '-120');
    cy.get('a[href="/ui/entrances/43"]')
      .closest('[data-result-id]')
      .should('contain.text', 'Latitude0Longitude0Altitude0');
    cy.get('a[href="/ui/entrances/44"]')
      .closest('[data-result-id]')
      .should('contain.text', 'Latitude-Longitude-Altitude1800');
    cy.get('a[href="/ui/entrances/45"]')
      .closest('[data-result-id]')
      .should('contain.text', 'Latitude-Longitude-Altitude-');
    cy.get('button[aria-label="Export"]').click();
    cy.contains('[role="menuitem"]', /^CSV$/).click();
    assertCsvRequest();
  });
});
