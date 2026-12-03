import { useContext } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { renderWithProviders as render } from '@/test/renderWithProviders';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import {
  AUTHORIZATION_FROM_AUTHOR,
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  IS_DELETED,
  IS_NEW,
  LICENSE_IN_FILE
} from './formElements/AddFileForm/FileHelpers';
import DocumentFormProvider, { DocumentFormContext } from './Provider';
import { validateDocumentForm } from './documentFormValidation';

// Validation is independent of the server-backed parent selection mechanism.
vi.mock('@/api/client', async importOriginal => ({
  ...(await importOriginal()),
  apiGet: async () => ({})
}));
vi.mock('./useParentDocumentSelection', () => ({ default: () => vi.fn() }));
vi.mock('./useGrantedPublicationLicense', () => ({
  default: id => ({
    license: id === 99 ? { id: 2, name: 'CC-BY' } : undefined
  })
}));

const ValidationState = () => {
  const { isFormValid } = useContext(DocumentFormContext);
  return <span>{isFormValid ? 'valid' : 'invalid'}</span>;
};

const FileStates = () => {
  const { document } = useContext(DocumentFormContext);
  return <span>{document.files.map(file => file.state).join(',')}</span>;
};

const PublicationOption = () => {
  const { document } = useContext(DocumentFormContext);
  return <span>{document.selectOptionAuthorizationDocument ?? 'unset'}</span>;
};

const PublicationControls = () => {
  const { document, updateAttribute, resetContext } =
    useContext(DocumentFormContext);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          updateAttribute('authorizationDocument', { id: 99 });
          updateAttribute('license', { id: 2, name: 'CC-BY' });
        }}>
        Set publication rights
      </button>
      <button
        type="button"
        onClick={() => updateAttribute('authorizationDocument', null)}>
        Clear authorization
      </button>
      <button type="button" onClick={() => resetContext()}>
        Reset document
      </button>
      <output data-testid="publication-license">
        {document.license?.name}
      </output>
      <PublicationOption />
    </>
  );
};

const DocumentTypeSelector = () => {
  const { updateAttribute } = useContext(DocumentFormContext);
  return (
    <>
      {[DocumentTypes.BOOK, DocumentTypes.COLLECTION, DocumentTypes.EVENT].map(
        type => (
          <button
            key={type}
            type="button"
            onClick={() => updateAttribute('type', type)}>
            {type}
          </button>
        )
      )}
      <button type="button" onClick={() => updateAttribute('files', [])}>
        Remove files
      </button>
      <ValidationState />
    </>
  );
};

const validDocument = {
  id: 42,
  type: DocumentTypes.ISSUE,
  title: 'Issue 42',
  description: 'A complete issue',
  authors: [{ id: 1 }],
  parent: { id: 41, title: 'Collection' }
};

const renderValidation = initialValues =>
  render(
    <DocumentFormProvider initialValues={initialValues}>
      <ValidationState />
    </DocumentFormProvider>
  );

describe('DocumentFormProvider parent validation', () => {
  it('preserves pending file states when a moderator reopens a proposal', () => {
    render(
      <DocumentFormProvider
        initialValues={{
          ...validDocument,
          files: [
            { fileName: 'renamed.pdf', state: 'IS_MODIFIED' },
            { fileName: 'deleted.pdf', state: 'IS_DELETED' },
            { fileName: 'intact.pdf' }
          ]
        }}>
        <FileStates />
      </DocumentFormProvider>
    );
    expect(
      screen.getByText('IS_MODIFIED,IS_DELETED,IS_INTACT')
    ).toBeInTheDocument();
  });
  it('accepts a distinct parent for a document type that requires one', async () => {
    renderValidation(validDocument);

    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  describe.each([DocumentTypes.ARTICLE, DocumentTypes.ISSUE])('%s', type => {
    it.each([{ id: 41 }, 41, '41'])(
      'accepts an existing parent without a title when editing: %j',
      async parent => {
        renderValidation({ ...validDocument, type, parent });

        await waitFor(() =>
          expect(screen.getByText('valid')).toBeInTheDocument()
        );
      }
    );

    it('rejects a missing parent when editing', async () => {
      renderValidation({ ...validDocument, type, parent: null });

      await waitFor(() =>
        expect(screen.getByText('invalid')).toBeInTheDocument()
      );
    });
  });

  it.each([42, '42', { id: '42', title: 'Current document' }])(
    'rejects the current document as its own parent: %j',
    async parent => {
      renderValidation({
        ...validDocument,
        parent
      });

      await waitFor(() =>
        expect(screen.getByText('invalid')).toBeInTheDocument()
      );
    }
  );

  it('ignores a stale parent on a document type that does not use one', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.COLLECTION,
      parent: { id: '42', title: 'Current document' }
    });

    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });
});

describe('DocumentFormProvider length validation', () => {
  it.each([
    ['title', 300],
    ['identifier', 250],
    ['pages', 20],
    ['issue', 100],
    ['creatorComment', 300]
  ])(
    'rejects a preloaded %s longer than %i characters',
    async (field, limit) => {
      renderValidation({
        ...validDocument,
        type: field === 'pages' ? DocumentTypes.ARTICLE : validDocument.type,
        [field]: 'x'.repeat(limit + 1)
      });

      await waitFor(() =>
        expect(screen.getByText('invalid')).toBeInTheDocument()
      );
    }
  );

  it.each([299, 300])('accepts a title of %i characters', async length => {
    renderValidation({ ...validDocument, title: 'x'.repeat(length) });

    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  it.each(['123456789-234567890', '123456789-2345678901'])(
    'accepts a long valid page range (%s)',
    async pages => {
      renderValidation({
        ...validDocument,
        type: DocumentTypes.ARTICLE,
        pages
      });

      await waitFor(() =>
        expect(screen.getByText('valid')).toBeInTheDocument()
      );
    }
  );

  it('rejects an oversized new file even when its display name is empty', async () => {
    renderValidation({
      ...validDocument,
      files: [
        {
          state: IS_NEW,
          fileName: '',
          file: { name: `${'a'.repeat(197)}.png` }
        }
      ]
    });

    await waitFor(() =>
      expect(screen.getByText('invalid')).toBeInTheDocument()
    );
  });

  it('identifies the oversized field so the form can explain the blocked save', () => {
    expect(
      validateDocumentForm(
        { ...validDocument, files: [], identifier: 'x'.repeat(251) },
        { isNewDocument: false, hasStoredAuthorization: false }
      ).lengthErrors
    ).toEqual([
      {
        field: 'identifier',
        label: 'Identifier',
        limit: 250,
        count: 251
      }
    ]);
  });

  it('ignores stale metadata that the document type does not expose', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.IMAGE,
      issue: 'x'.repeat(101),
      pages: 'x'.repeat(101)
    });

    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });
});

describe('DocumentFormProvider publication authorization', () => {
  it('rejects removal of an authorization that was stored when editing began', async () => {
    render(
      <DocumentFormProvider
        initialValues={{
          ...validDocument,
          type: DocumentTypes.COLLECTION,
          authorizationDocument: { id: 99 },
          license: { id: 2, name: 'CC-BY' }
        }}>
        <DocumentTypeSelector />
        <PublicationControls />
      </DocumentFormProvider>
    );
    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Clear authorization'));
    await waitFor(() =>
      expect(screen.getByText('invalid')).toBeInTheDocument()
    );
  });

  it('discards the previous collection rights draft when the form is reset', () => {
    render(
      <DocumentFormProvider>
        <DocumentTypeSelector />
        <PublicationControls />
      </DocumentFormProvider>
    );
    fireEvent.click(screen.getByText(DocumentTypes.COLLECTION));
    fireEvent.click(screen.getByText('Set publication rights'));
    fireEvent.click(screen.getByText(DocumentTypes.BOOK));
    fireEvent.click(screen.getByText('Reset document'));
    fireEvent.click(screen.getByText(DocumentTypes.COLLECTION));
    expect(screen.getByText('unset')).toBeInTheDocument();
    expect(screen.getByTestId('publication-license')).toBeEmptyDOMElement();
  });

  it('accepts a collection without authorization or license', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.COLLECTION,
      authorizationDocument: null,
      license: null
    });
    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  it.each([null, 'CC-BY', { name: 'CC-BY' }])(
    'rejects a collection authorization without a resolved license: %j',
    async license => {
      renderValidation({
        ...validDocument,
        type: DocumentTypes.COLLECTION,
        authorizationDocument: { id: 100 },
        license
      });
      await waitFor(() =>
        expect(screen.getByText('invalid')).toBeInTheDocument()
      );
    }
  );

  it('accepts collection rights without a file', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.COLLECTION,
      authorizationDocument: { id: 99 },
      license: { id: 2, name: 'CC-BY' }
    });
    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  it('rejects a collection authorization without an id', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.COLLECTION,
      authorizationDocument: { title: 'Unresolved permission' },
      license: { id: 2, name: 'CC-BY' }
    });
    await waitFor(() =>
      expect(screen.getByText('invalid')).toBeInTheDocument()
    );
  });

  it.each([null, { id: 41, title: 'Collection' }])(
    'deduces the missing option from an authorization (parent: %j)',
    parent => {
      render(
        <DocumentFormProvider
          initialValues={{
            ...validDocument,
            parent,
            authorizationDocument: { id: 99, title: 'Permission' }
          }}>
          <PublicationOption />
        </DocumentFormProvider>
      );
      expect(
        screen.getByText(DOCUMENT_AUTHORIZE_TO_PUBLISH)
      ).toBeInTheDocument();
    }
  );

  it.each([AUTHORIZATION_FROM_AUTHOR, LICENSE_IN_FILE])(
    'uses an attached authorization in place of the saved option %s',
    option => {
      render(
        <DocumentFormProvider
          initialValues={{
            ...validDocument,
            option,
            authorizationDocument: { id: 99, title: 'Permission' }
          }}>
          <PublicationOption />
        </DocumentFormProvider>
      );
      expect(
        screen.getByText(DOCUMENT_AUTHORIZE_TO_PUBLISH)
      ).toBeInTheDocument();
    }
  );

  it('leaves the option unset when no authorization is supplied', () => {
    render(
      <DocumentFormProvider initialValues={validDocument}>
        <PublicationOption />
      </DocumentFormProvider>
    );
    expect(screen.getByText('unset')).toBeInTheDocument();
  });

  it.each(['CC-BY', { name: 'CC-BY' }, null])(
    'rejects a file publication until its license has an id (%j)',
    async license => {
      renderValidation({
        ...validDocument,
        license,
        authorizationDocument: null,
        option: LICENSE_IN_FILE,
        files: [{ fileName: 'issue.pdf' }]
      });
      await waitFor(() =>
        expect(screen.getByText('invalid')).toBeInTheDocument()
      );
    }
  );

  it('accepts a resolved license and a deduced authorization option', async () => {
    renderValidation({
      ...validDocument,
      license: { id: 2, name: 'CC-BY' },
      authorizationDocument: { id: 99, title: 'Permission' },
      files: [{ fileName: 'issue.pdf' }]
    });
    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  it('does not require a resolved license when all files are deleted', async () => {
    renderValidation({
      ...validDocument,
      license: 'CC-BY',
      files: [{ fileName: 'issue.pdf', state: IS_DELETED }]
    });
    await waitFor(() => expect(screen.getByText('valid')).toBeInTheDocument());
  });

  it('requires a granted license for an authorization document', async () => {
    renderValidation({
      ...validDocument,
      type: DocumentTypes.AUTHORIZATION_TO_PUBLISH,
      license: null,
      files: [{ fileName: 'permission.pdf' }]
    });
    await waitFor(() =>
      expect(screen.getByText('invalid')).toBeInTheDocument()
    );
  });
});

describe('DocumentFormProvider PDF pagination validation', () => {
  it.each([DocumentTypes.COLLECTION, DocumentTypes.EVENT])(
    'requires removal of attachments when switching to %s',
    async type => {
      render(
        <DocumentFormProvider
          initialValues={{
            ...validDocument,
            type: DocumentTypes.BOOK,
            datePublication: '2026-01-01',
            option: AUTHORIZATION_FROM_AUTHOR,
            license: { id: 2, name: 'CC-BY-SA' },
            files: [{ fileName: 'book.pdf', pdfPageOffset: NaN }]
          }}>
          <DocumentTypeSelector />
        </DocumentFormProvider>
      );
      expect(screen.getByText('invalid')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: type }));
      expect(screen.getByText('invalid')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Remove files' }));
      expect(screen.getByText('valid')).toBeInTheDocument();
    }
  );
});
