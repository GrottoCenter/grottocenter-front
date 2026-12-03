import { DOCUMENT_AUTHORIZE_TO_PUBLISH } from '@/components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';
import {
  DocumentTypes,
  filterDocumentPayload,
  filterParentDocumentResults,
  getDocumentLicenseSource,
  getDocumentTypeRules,
  hasSameDocumentId,
  isDocumentSelfParent
} from './documentTypeHelpers';

describe('document license source', () => {
  const sharingChoice = {
    selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH
  };

  it.each([
    [DocumentTypes.AUTHORIZATION_TO_PUBLISH, sharingChoice, true, 'granted'],
    [DocumentTypes.COLLECTION, sharingChoice, false, 'sharing'],
    [DocumentTypes.ARTICLE, sharingChoice, true, 'sharing'],
    [
      DocumentTypes.ARTICLE,
      { ...sharingChoice, authorizationDocument: { id: 2 } },
      false,
      'sharing'
    ],
    [DocumentTypes.EVENT, { id: 1, ...sharingChoice }, false, 'stored'],
    [DocumentTypes.ARTICLE, sharingChoice, false, null]
  ])(
    'chooses the license source for %s (%j, file retained %s)',
    (type, document, hasRetainedFile, expected) => {
      expect(
        getDocumentLicenseSource(
          document,
          getDocumentTypeRules(type),
          hasRetainedFile
        )
      ).toBe(expected);
    }
  );
});

describe('document parent safeguards', () => {
  it('compares ids independently of their route/API representation', () => {
    expect(hasSameDocumentId(42, '42')).toBe(true);
    expect(hasSameDocumentId(42, 43)).toBe(false);
    expect(hasSameDocumentId(null, null)).toBe(false);
  });

  describe('document payload metadata', () => {
    it('retains the granted license on a publication authorization record', () => {
      expect(
        filterDocumentPayload({
          type: DocumentTypes.AUTHORIZATION_TO_PUBLISH,
          license: { id: 2 },
          authorizationDocument: { id: 99 },
          selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH,
          files: [{ id: 7 }],
          parent: { id: 3 }
        })
      ).toEqual({
        type: DocumentTypes.AUTHORIZATION_TO_PUBLISH,
        license: { id: 2 },
        files: [{ id: 7 }]
      });
    });
    it('retains collection publication rights but never attachments', () => {
      const rights = {
        license: { id: 2, name: 'CC-BY' },
        authorizationDocument: { id: 99 },
        selectOptionAuthorizationDocument: DOCUMENT_AUTHORIZE_TO_PUBLISH
      };
      expect(
        filterDocumentPayload({
          type: DocumentTypes.COLLECTION,
          ...rights,
          files: [{ id: 10 }],
          parent: { id: 11 }
        })
      ).toEqual({ type: DocumentTypes.COLLECTION, ...rights });
    });

    it.each([DocumentTypes.IMAGE, DocumentTypes.BOOK])(
      'omits issue and pages for %s when their inputs are not displayed',
      type => {
        expect(
          filterDocumentPayload({
            type,
            title: 'A title',
            pages: 'a'.repeat(101),
            issue: 'b'.repeat(101)
          })
        ).toEqual({ type, title: 'A title' });
      }
    );

    it('retains pages for articles and issue numbers for periodical issues', () => {
      expect(
        filterDocumentPayload({
          type: DocumentTypes.ARTICLE,
          pages: '10-12',
          issue: 'Volume 2'
        })
      ).toEqual({ type: DocumentTypes.ARTICLE, pages: '10-12' });
      expect(
        filterDocumentPayload({
          type: DocumentTypes.ISSUE,
          pages: '10-12',
          issue: 'Volume 2'
        })
      ).toEqual({ type: DocumentTypes.ISSUE, issue: 'Volume 2' });
    });
  });

  it('recognizes a document that is its own parent', () => {
    expect(isDocumentSelfParent({ id: 42, parent: { id: '42' } })).toBe(true);
    expect(isDocumentSelfParent({ id: 42, parent: { id: 41 } })).toBe(false);
  });

  it('removes the current document from parent search results', () => {
    const results = [
      { id: 41, title: 'Parent' },
      { id: 42, title: 'Current document' },
      { id: 43, title: 'Other parent' }
    ];

    expect(filterParentDocumentResults(results, '42')).toEqual([
      results[0],
      results[2]
    ]);
  });
});

describe('document attachment rules', () => {
  it.each([
    DocumentTypes.TOPOGRAPHIC_DATA,
    DocumentTypes.INTERACTIVE_RESOURCE,
    DocumentTypes.AUTHORIZATION_TO_PUBLISH
  ])(
    'allows a submission without a file but warns before submitting %s',
    type =>
      expect(getDocumentTypeRules(type)).toMatchObject({
        allowsFiles: true,
        expectFile: true
      })
  );

  it('allows a book file or a cover image', () => {
    expect(getDocumentTypeRules(DocumentTypes.BOOK).accept.extensions).toEqual(
      expect.arrayContaining(['pdf', 'jpeg', 'png'])
    );
  });
});
