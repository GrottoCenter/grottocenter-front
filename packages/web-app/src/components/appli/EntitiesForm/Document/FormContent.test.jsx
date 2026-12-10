import { useContext } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { renderWithProviders } from '@/test/renderWithProviders';
import { useDocument } from '@/hooks/queries/useDocument';
import {
  DocumentTypes,
  documentTypeHelpers
} from '@/utils/documentTypeHelpers';
import messages from '@/../public/lang/en.json';
import DocumentFormProvider, { DocumentFormContext } from './Provider';
import FormContent from './FormContent';

vi.mock('@/hooks', () => ({
  useLanguages: () => ({ data: [] }),
  useLicenses: () => ({ data: [] }),
  findLicenseByName: () => undefined,
  useIdentifierTypes: () => ({ data: [] }),
  useOnlineStatus: () => true
}));

vi.mock('./formElements/DocumentTypeSelect', () => ({ default: () => null }));
vi.mock('@/hooks/queries/useDocument', () => ({ useDocument: vi.fn() }));
vi.mock('./formElements/AuthorAndSharing', () => ({ default: () => null }));
vi.mock('@/components/common/LanguageSelect', () => ({ default: () => null }));
vi.mock('./formElements/ParentDocumentSelect', () => ({ default: () => null }));
vi.mock('./formElements/MultipleISORegionsSelect', () => ({
  default: () => null
}));
vi.mock('./formElements/MultipleSubjectsSelect', () => ({
  default: () => null
}));
vi.mock('@/components/appli/OrganizationSelect', () => ({
  default: () => null
}));
vi.mock('./formElements/AddFileForm', () => ({
  default: ({ showUploader, files }) => (
    <>
      {showUploader && <button type="button">Choose files</button>}
      {files.map(file => (
        <span key={file.fileName}>{file.fileName}</span>
      ))}
    </>
  )
}));

beforeEach(() => {
  useDocument.mockReturnValue({});
});

const ValidationControls = () => {
  const { updateAttribute, blockingField, flagValidationError } =
    useContext(DocumentFormContext);
  return (
    <>
      <output data-testid="blocking-document-field">{blockingField}</output>
      <button type="button" onClick={flagValidationError}>
        Show validation error
      </button>
      <button
        type="button"
        onClick={() => updateAttribute('identifier', 'x'.repeat(251))}>
        Load oversized identifier
      </button>
    </>
  );
};

const renderForm = (overrides, linkedPointName = null) =>
  renderWithProviders(
    <MemoryRouter>
      <DocumentFormProvider
        initialValues={{
          id: 42,
          type: DocumentTypes.COLLECTION,
          title: 'Test collection',
          description: 'A collection of documents',
          authors: [{ id: 1 }],
          identifierType: { id: 'url', regexp: '^.*$' },
          ...overrides
        }}>
        <FormContent linkedPointName={linkedPointName} />
        <ValidationControls />
      </DocumentFormProvider>
    </MemoryRouter>,
    { messages }
  );

it('shows the linked point notice without a linked entrance', () => {
  renderForm({ id: undefined }, 'Underground station');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'This document will be linked to point: Underground station'
  );
  expect(screen.queryByText(/linked to entrance/)).not.toBeInTheDocument();
});

describe('Document advanced metadata length errors', () => {
  it.each([true, false])(
    'keeps metadata open after correcting an error (prefilled: %s)',
    async isPrefilled => {
      renderForm({ identifier: isPrefilled ? 'x'.repeat(251) : '' });
      const summary = screen.getByRole('button', { name: 'Advanced metadata' });

      if (!isPrefilled) {
        expect(summary).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(screen.getByText('Load oversized identifier'));
      }
      await waitFor(() =>
        expect(summary).toHaveAttribute('aria-expanded', 'true')
      );
      expect(screen.getByTestId('blocking-document-field')).toHaveTextContent(
        'identifier'
      );

      const input = screen.getByRole('textbox', { name: 'Identifier' });
      input.focus();
      fireEvent.change(input, { target: { value: 'x'.repeat(250) } });

      await waitFor(() =>
        expect(input).toHaveAttribute('aria-invalid', 'false')
      );
      expect(summary).toHaveAttribute('aria-expanded', 'true');
      expect(input).toHaveFocus();
      expect(input).toBeVisible();
      await waitFor(() =>
        expect(
          screen.getByTestId('blocking-document-field')
        ).toBeEmptyDOMElement()
      );

      fireEvent.click(summary);
      expect(summary).toHaveAttribute('aria-expanded', 'false');
    }
  );
});

it('reveals and focuses an invalid identifier in the advanced section', () => {
  renderForm({ identifier: '1234', identifierType: null });
  const summary = screen.getByRole('button', { name: 'Advanced metadata' });
  expect(summary).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(
    screen.getByRole('button', { name: 'Show validation error' })
  );
  expect(summary).toHaveAttribute('aria-expanded', 'true');
  expect(
    screen.getByRole('combobox', { name: /Identifier Type/ })
  ).toHaveFocus();
  const identifier = screen.getByRole('textbox', { name: 'Identifier' });
  fireEvent.change(identifier, { target: { value: '' } });
  expect(summary).toHaveAttribute('aria-expanded', 'true');
});

describe('Document publication date visibility', () => {
  // Load the real lazy editor before timing its visibility assertions.
  beforeAll(() => import('./formElements/PublicationDatePicker'), 30000);
  const datedTypes = Object.values(DocumentTypes).filter(
    type =>
      !documentTypeHelpers.isUnknown(type) &&
      !documentTypeHelpers.isCollection(type)
  );

  it.each(datedTypes)(
    'shows one date editor outside advanced metadata for %s',
    async type => {
      renderForm({ type, identifierType: null });
      const date = await screen.findByTestId('document-publication-date');
      expect(date).toBeVisible();
      expect(screen.getAllByTestId('document-publication-date')).toHaveLength(
        1
      );
      expect(
        date.closest('[data-testid="document-advanced-metadata"]')
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Open calendar' })
      ).toBeVisible();
      const advanced = screen.queryByRole('button', {
        name: 'Advanced metadata'
      });
      if (advanced) expect(advanced).toHaveAttribute('aria-expanded', 'false');
    }
  );

  it('does not add a date editor to collections', () => {
    renderForm();
    expect(screen.queryByTestId('document-publication-date')).toBeNull();
  });

  it('accepts a future event date in the same field as a partial date', async () => {
    renderForm({ type: DocumentTypes.EVENT, description: '' });
    const input = await screen.findByRole('textbox', { name: /Event date/ });
    const nextYear = String(new Date().getFullYear() + 1);
    fireEvent.change(input, { target: { value: nextYear } });
    expect(screen.getByTestId('blocking-document-field')).toBeEmptyDOMElement();
    fireEvent.change(input, { target: { value: `${nextYear}-02-30` } });
    expect(screen.getByTestId('blocking-document-field')).toHaveTextContent(
      'date'
    );
  });
});

it('puts the collection before files and the issue number in the main form', () => {
  const { container } = renderForm({ type: DocumentTypes.ISSUE });
  const parents = container.querySelectorAll('[data-document-field="parent"]');
  expect(parents).toHaveLength(1);
  const [parent] = parents;
  expect(
    parent.compareDocumentPosition(
      screen.getByRole('button', { name: 'Choose files' })
    )
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(
    parent.compareDocumentPosition(screen.getByTestId('document-title'))
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  const input = screen.getByRole('textbox', { name: 'Periodical issue' });
  expect(input).toBeVisible();
  expect(
    input.closest('[data-testid="document-advanced-metadata"]')
  ).toBeNull();
});

describe('Article publication source', () => {
  const parent = { id: 21, type: DocumentTypes.ISSUE, title: 'Issue 21' };
  const renderArticle = overrides =>
    renderForm({ type: DocumentTypes.ARTICLE, parent, ...overrides });
  const disclosureName = messages['documentForm.addArticleFiles'];
  const findPicker = () =>
    screen.queryByRole('button', { name: 'Choose files' });

  it('hides the upload before an issue is selected', () => {
    renderArticle({ parent: null });
    expect(findPicker()).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: disclosureName })
    ).not.toBeInTheDocument();
  });

  it('waits for the issue details before showing a file picker', () => {
    useDocument.mockReturnValue({ isPending: true });
    renderArticle();
    expect(findPicker()).not.toBeInTheDocument();
  });

  it.each([
    [{ files: [{ fileName: 'Issue.PDF' }] }, 'documentForm.issueHasPdfFile'],
    [
      {
        identifier: 'https://example.org/issue.pdf?download=1',
        identifierType: 'url'
      },
      'documentForm.issueHasPdfLink'
    ]
  ])('discloses the standard upload for a PDF source', (source, status) => {
    useDocument.mockReturnValue({
      data: { ...parent, ...source },
      isSuccess: true
    });
    renderArticle();
    expect(useDocument).toHaveBeenCalledWith(parent.id);
    expect(
      screen.getByRole('group', { name: 'Files' })
    ).toHaveAccessibleDescription(
      `${messages[status]} ${messages['documentForm.articlePagesSuffice']}`
    );
    expect(
      screen.getByRole('textbox', { name: 'Pages (e.g. 10 or 10-12)' })
    ).toBeVisible();
    expect(
      screen.getByRole('textbox', { name: 'Exact title of the article' })
    ).toBeRequired();
    expect(
      screen.getByRole('textbox', { name: 'Article summary' })
    ).toBeVisible();
    const disclosure = screen.getByRole('button', { name: disclosureName });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(findPicker()).not.toBeInTheDocument();
    fireEvent.click(disclosure);
    expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    expect(findPicker()).toBeVisible();
  });

  it('shows the upload area by default for an issue without a PDF', () => {
    useDocument.mockReturnValue({ data: parent, isSuccess: true });
    renderArticle();
    expect(
      screen.getByText(messages['documentForm.issueHasNoPdf'])
    ).toBeVisible();
    expect(findPicker()).toBeVisible();
    expect(
      screen.queryByRole('button', { name: disclosureName })
    ).not.toBeInTheDocument();
  });

  it('allows independent uploads after an issue lookup fails', () => {
    useDocument.mockReturnValue({ isError: true });
    renderArticle();
    expect(findPicker()).toBeVisible();
    expect(
      screen.queryByText(messages['documentForm.issueHasNoPdf'])
    ).not.toBeInTheDocument();
  });

  it('opens the upload for existing files and keeps them visible when collapsed', () => {
    useDocument.mockReturnValue({
      data: { ...parent, files: [{ fileName: 'issue.pdf' }] },
      isSuccess: true
    });
    renderArticle({ files: [{ fileName: 'article.pdf' }] });
    const disclosure = screen.getByRole('button', { name: disclosureName });
    expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    expect(findPicker()).toBeVisible();
    fireEvent.click(disclosure);
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(findPicker()).not.toBeInTheDocument();
    expect(screen.getByText('article.pdf')).toBeVisible();
  });
});
