export const mockDocumentFormApis = () => {
  cy.disableServiceWorker();
  cy.mockApiCatchAll();
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/account' },
    { body: { id: 1, nickname: 'TestCaver', language: 'fra' } }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/documents/types' },
    { fixture: 'document-types.json' }
  );
  cy.intercept(
    { method: 'GET', pathname: '/api/v1/languages' },
    { body: { languages: [{ id: 'fra', part1: 'fr', refName: 'French' }] } }
  );
  [
    ['documents/identifierTypes', 'identifierTypes'],
    ['documents/subjects', 'subjects'],
    ['file-formats', 'fileFormats'],
    ['licenses', 'licenses'],
    ['documents', 'documents']
  ].forEach(([path, key]) => {
    cy.intercept(
      { method: 'GET', pathname: `/api/v1/${path}` },
      { body: { [key]: [] } }
    );
  });
  cy.loginAs();
};
