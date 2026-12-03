import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { apiGet, apiPost, apiPostForm, apiPutForm } from '@/api/client';
import { documentKeys, referenceKeys } from '@/api/queryKeys';
import {
  getDocumentDetailsUrl,
  getLicensesUrl,
  putDocumentUrl,
  quickSearchUrl
} from '@/conf/apiRoutes';
import {
  createTestQueryClient,
  renderWithProviders
} from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import DocumentSubmission from './index';
import {
  AUTHORIZATION_FROM_AUTHOR,
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  LICENSE_IN_FILE
} from './formElements/AddFileForm/FileHelpers';

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiGetWithRange: vi.fn(),
  apiPutForm: vi.fn(),
  apiPostForm: vi.fn(),
  apiPost: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn()
}));

const permission = { id: 99, title: 'Publication permission' };
const permissionDetails = {
  ...permission,
  type: 'Authorization To Publish',
  isValidated: true,
  license: 'CC-BY'
};
const ccBy = {
  id: 2,
  name: 'CC-BY',
  url: 'https://creativecommons.org/licenses/by/4.0/'
};
const ccBySa = { id: 1, name: 'CC-BY-SA' };
const collection = { id: 41, type: 'Collection', title: 'Collection' };
const initialDocument = {
  id: 42,
  type: 'Issue',
  title: 'Issue 42',
  description: 'Issue summary',
  parent: collection,
  authorizationDocument: permission,
  license: 'CC-BY',
  authors: [{ id: 1, nickname: 'Original author' }],
  mainLanguage: 'eng',
  files: []
};

const renderSubmission = (
  overrides = {},
  { isNewDocument = false, persistedDocument, queryClient } = {}
) => {
  const onSuccess = vi.fn();
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <DocumentSubmission
          initialValues={
            isNewDocument ? undefined : { ...initialDocument, ...overrides }
          }
          onSuccess={onSuccess}
          persistedDocument={persistedDocument}
        />
      )
    }
  ]);
  const rendered = renderWithProviders(<RouterProvider router={router} />, {
    messages,
    queryClient,
    preloadedState: {
      login: {
        authTokenDecoded: {
          id: 1,
          nickname: 'Original author',
          groups: [{ id: 1, name: 'User' }],
          exp: Date.now() / 1000 + 3600
        }
      }
    }
  });
  return { ...rendered, onSuccess };
};

const addFile = async container => {
  await waitFor(() =>
    expect(screen.getByTestId('file-dropzone')).toHaveAttribute(
      'aria-disabled',
      'false'
    )
  );
  const input = container.querySelector('input[type="file"]');
  await act(async () => {
    fireEvent.change(input, {
      target: {
        files: [new File(['PDF'], 'issue.pdf', { type: 'application/pdf' })]
      }
    });
  });
  await screen.findByTestId('selected-file-issue.pdf');
};

const openAdvancedMetadata = () => {
  const toggle = screen.getByRole('button', { name: 'Advanced metadata' });
  if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
};

const selectAuthorization = async (title = permission.title, query = title) => {
  const user = userEvent.setup();
  const replace = screen.queryByRole('button', {
    name: 'Replace authorization'
  });
  if (replace) fireEvent.click(replace);
  const input = screen.getByTestId('authorization-document-search');
  if (input.closest('[data-testid="document-advanced-metadata"]'))
    openAdvancedMetadata();
  await user.clear(input);
  await user.type(input, query);
  const option = await screen.findByRole('option', {
    name: new RegExp(title)
  });
  expect(within(option).getByTestId('document-type-icon')).toHaveAccessibleName(
    messages['Authorization To Publish']
  );
  await user.click(option);
};

const selectSharingBasis = testId => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Sharing basis/ }));
  fireEvent.click(screen.getByTestId(testId));
};

const selectLicense = async id => {
  fireEvent.mouseDown(
    within(screen.getByTestId('document-license')).getByRole('combobox')
  );
  fireEvent.click(await screen.findByTestId(`document-license-option-${id}`));
};

const enterTitle = value => {
  fireEvent.change(
    screen.getByTestId('document-title').querySelector('input'),
    { target: { value } }
  );
};

const mockCollectionAuthorization = () => {
  const defaultGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}${collection.id}`
      ? Promise.resolve({ ...collection, authorizationDocument: permission })
      : defaultGet(url)
  );
};

const selectArticleIssue = async issue => {
  const defaultGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}${issue.id}`
      ? Promise.resolve(issue)
      : defaultGet(url)
  );
  apiPost.mockResolvedValue({ results: [issue] });
  fireEvent.click(await screen.findByTestId('document-other-types-toggle'));
  fireEvent.click(screen.getByTestId('document-type-18'));
  const user = userEvent.setup();
  await user.type(screen.getByTestId('document-parent-search'), issue.title);
  await user.click(await screen.findByRole('option', { name: /Issue 42/ }));
};

describe('editing document publication rights', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiGet.mockImplementation(async url => {
      if (url === getLicensesUrl) return { licenses: [ccBy, ccBySa] };
      if (url === `${getDocumentDetailsUrl}99`) return permissionDetails;
      if (url === `${getDocumentDetailsUrl}100`)
        return { ...permissionDetails, id: 100, license: ccBySa.name };
      return {
        languages: [{ id: 'eng', part1: 'en', refName: 'English' }],
        documentTypes: [
          { id: 3, name: 'Issue' },
          { id: 4, name: 'Collection' },
          { id: 5, name: 'Image' },
          { id: 6, name: 'Book' },
          { id: 18, name: 'Article' },
          { id: 20, name: 'Authorization To Publish' }
        ],
        fileFormats: [{ mimeType: 'application/pdf', extension: 'pdf' }],
        identifierTypes: [],
        subjects: []
      };
    });
    apiPost.mockResolvedValue({
      results: [{ ...permission, id: String(permission.id) }]
    });
    apiPostForm.mockResolvedValue({ id: 43 });
    apiPutForm.mockResolvedValue({ id: 42 });
  });

  it.each([true, false])(
    'requires and submits a granted license on a publication authorization (creation: %s)',
    async isNewDocument => {
      renderSubmission(
        {
          ...permissionDetails,
          id: 42,
          parent: null,
          license: null,
          authorizationDocument: null
        },
        { isNewDocument }
      );
      if (isNewDocument) {
        fireEvent.click(await screen.findByTestId('document-type-20'));
        enterTitle('Permission letter');
        fireEvent.click(
          screen.getByRole('button', { name: 'Add me as an author' })
        );
      }
      expect(
        screen.getByRole('combobox', { name: 'Granted license' })
      ).toHaveAttribute('aria-required', 'true');
      expect(
        screen.getByText(messages['documentForm.grantedLicenseScope'])
      ).toBeVisible();
      const submit = screen.getByTestId('document-submit');
      expect(submit).toBeEnabled();
      fireEvent.click(submit);
      const api = isNewDocument ? apiPostForm : apiPutForm;
      expect(api).not.toHaveBeenCalled();

      await selectLicense(2);
      await waitFor(() => expect(submit).toBeEnabled());
      fireEvent.click(submit);
      fireEvent.click(
        await screen.findByRole('button', { name: 'Submit anyway' })
      );
      await waitFor(() => expect(api).toHaveBeenCalledOnce());
      const body = api.mock.calls[0][1];
      expect(body.get('license[id]')).toBe('2');
      expect(body.has('option')).toBe(false);
      expect(body.has('authorizationDocument[id]')).toBe(false);
    }
  );

  describe.each(['Article', 'Issue'])('%s parent normalization', type => {
    it.each([{ id: 41 }, 41, '41'])(
      'submits an untitled existing parent as parent[id]: %j',
      async parent => {
        const { onSuccess } = renderSubmission({
          type,
          parent
        });
        const submit = screen.getByRole('button', { name: 'Update' });
        await waitFor(() => expect(submit).toBeEnabled());
        fireEvent.click(submit);

        await waitFor(() => expect(apiPutForm).toHaveBeenCalledTimes(1));
        const [url, body] = apiPutForm.mock.calls[0];
        expect(url).toBe(putDocumentUrl(42));
        expect(body.get('parent[id]')).toBe('41');
        expect(body.has('parent')).toBe(false);
        expect(body.get('type')).toBe(type);
        await waitFor(() => expect(onSuccess).toHaveBeenCalled());
      }
    );
    it.each([42, '42'])('blocks a bare self-parent id: %j', async parent => {
      renderSubmission({ type, parent });
      const submit = screen.getByRole('button', { name: 'Update' });
      fireEvent.click(submit);
      expect(apiPutForm).not.toHaveBeenCalled();
    });
  });

  it('links the inherited authorization and names its source issue for article attachments', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    await selectArticleIssue({
      ...initialDocument,
      option: DOCUMENT_AUTHORIZE_TO_PUBLISH
    });
    const inherited = await screen.findByTestId('document-inherited-sharing');
    expect(inherited).toHaveTextContent(
      'These sharing conditions come from Issue 42.'
    );
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-author-me'));
    const sharing = await screen.findByTestId('document-inherited-sharing');
    expect(sharing).toHaveTextContent(
      'This publication authorization comes from the issue Issue 42.'
    );
    expect(sharing).toHaveTextContent(
      'Check that it also covers the files added to the article.'
    );
    expect(
      within(sharing).getByRole('link', { name: permission.title })
    ).toHaveAttribute('href', '/ui/documents/99');
    expect(
      await within(sharing).findByRole('img', { name: 'CC-BY' })
    ).toBeVisible();
  });

  it('requires an explicit license for an article attachment without inherited authorization', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    await selectArticleIssue({
      ...initialDocument,
      authorizationDocument: null
    });
    enterTitle('An article with an attachment');
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-author-me'));
    const license = await screen.findByTestId('document-license');
    expect(within(license).queryByRole('img')).not.toBeInTheDocument();
    const submit = screen.getByTestId('document-submit');
    fireEvent.click(submit);
    expect(apiPostForm).not.toHaveBeenCalled();

    await selectLicense(ccBySa.id);
    fireEvent.click(submit);
    await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
    const [, body] = apiPostForm.mock.calls[0];
    expect(body.get('license[id]')).toBe('1');
  });

  it('submits a new file with the granted license and inferred authorization without reselecting the parent', async () => {
    const { container, onSuccess } = renderSubmission();
    await addFile(container);

    expect(
      screen.queryByTestId('document-sharing-basis')
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Replace authorization' })
    ).toBeEnabled();
    expect(screen.queryByTestId('document-inherited-sharing')).toBeNull();
    expect(screen.getByText(permission.title)).toBeVisible();
    expect(screen.getByText('Original author')).toBeInTheDocument();
    expect(
      await screen.findByTestId('authorization-granted-license')
    ).toBeVisible();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();

    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledTimes(1));
    const [url, body] = apiPutForm.mock.calls[0];
    expect(url).toBe(putDocumentUrl(42));
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    expect(body.get('license[id]')).toBe('2');
    expect(body.get('license[name]')).toBe('CC-BY');
    expect(body.get('authorizationDocument[id]')).toBe('99');
    expect(body.get('authors[0][id]')).toBe('1');
    expect(body.get('files').name).toBe('issue.pdf');
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });

  it('can choose different conditions after inheriting the collection authorization', async () => {
    mockCollectionAuthorization();
    const { container } = renderSubmission({
      authorizationDocument: null,
      license: ccBySa.name
    });
    await addFile(container);
    const sharing = await screen.findByTestId('document-inherited-sharing');
    expect(
      await within(sharing).findByRole('img', { name: ccBy.name })
    ).toBeVisible();
    fireEvent.click(
      within(sharing).getByRole('button', {
        name: messages['documentForm.chooseOtherSharing']
      })
    );
    expect(
      screen.queryByTestId('document-inherited-sharing')
    ).not.toBeInTheDocument();
    selectSharingBasis('publication-license-in-file');
    await selectLicense(ccBySa.id);
    fireEvent.click(screen.getByTestId('document-submit'));
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const [, body] = apiPutForm.mock.calls[0];
    expect(body.get('option')).toBe(LICENSE_IN_FILE);
    expect(body.get('license[id]')).toBe('1');
    expect(body.has('authorizationDocument[id]')).toBe(false);
  });

  it.each([
    [collection.id, 'documentForm.parentAuthorizationLoadFailed'],
    [permission.id, 'documentForm.unavailableGrantedLicense']
  ])(
    'retries failed document %s when resolving inherited rights',
    async (id, message) => {
      mockCollectionAuthorization();
      const defaultGet = apiGet.getMockImplementation();
      const failedUrl = `${getDocumentDetailsUrl}${id}`;
      apiGet.mockImplementation(url =>
        url === failedUrl
          ? Promise.reject(new Error('Document unavailable'))
          : defaultGet(url)
      );
      const { container } = renderSubmission({ authorizationDocument: null });
      await addFile(container);

      expect(await screen.findByText(messages[message])).toBeVisible();
      const submit = screen.getByTestId('document-submit');
      expect(submit).toBeDisabled();
      fireEvent.submit(submit.form);
      expect(apiPutForm).not.toHaveBeenCalled();

      apiGet.mockImplementation(defaultGet);
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      const sharing = await screen.findByTestId('document-inherited-sharing');
      expect(
        within(sharing).getByRole('img', { name: ccBy.name })
      ).toBeVisible();
      expect(submit).toBeEnabled();
      fireEvent.click(submit);
      await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
      const [, body] = apiPutForm.mock.calls[0];
      expect(body.get('authorizationDocument[id]')).toBe(String(permission.id));
      expect(body.get('license[id]')).toBe(String(ccBy.id));
    }
  );

  it('lets the contributor choose different terms after a failed collection lookup', async () => {
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}${collection.id}`
        ? Promise.reject(new Error('Collection unavailable'))
        : defaultGet(url)
    );
    const { container } = renderSubmission({ authorizationDocument: null });
    await addFile(container);
    fireEvent.click(
      await screen.findByRole('button', {
        name: messages['documentForm.chooseOtherSharing']
      })
    );
    expect(
      screen.getByRole('combobox', { name: /Sharing basis/ })
    ).toHaveFocus();
    selectSharingBasis('publication-license-in-file');
    await selectLicense(ccBySa.id);
    fireEvent.click(screen.getByTestId('document-submit'));
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const [, body] = apiPutForm.mock.calls[0];
    expect(body.get('option')).toBe(LICENSE_IN_FILE);
    expect(body.has('authorizationDocument[id]')).toBe(false);
  });

  it('checks inherited authorization again when the first file is added after a file-free decline', async () => {
    let canLoadAuthorization = false;
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}${permission.id}` &&
      !canLoadAuthorization
        ? Promise.reject(new Error('Permission unavailable'))
        : defaultGet(url)
    );
    const { container } = renderSubmission({}, { isNewDocument: true });
    await selectArticleIssue({
      ...initialDocument,
      option: DOCUMENT_AUTHORIZE_TO_PUBLISH
    });
    fireEvent.click(
      await screen.findByRole('button', {
        name: messages['documentForm.continueWithoutInheritedAuthorization']
      })
    );
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();

    canLoadAuthorization = true;
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-author-me'));
    const sharing = await screen.findByTestId('document-inherited-sharing');
    expect(within(sharing).getByRole('img', { name: ccBy.name })).toBeVisible();
  });

  it('checks for inherited rights only after a new file is added to an existing issue', async () => {
    mockCollectionAuthorization();
    const { container } = renderSubmission({
      authorizationDocument: null,
      files: [{ id: 8, fileName: 'hosted.pdf', completePath: '/hosted.pdf' }]
    });
    enterTitle('Updated issue title');
    expect(await screen.findByTestId('document-sharing-basis')).toBeVisible();
    expect(apiGet).not.toHaveBeenCalledWith(
      `${getDocumentDetailsUrl}${collection.id}`
    );
    expect(screen.queryByTestId('document-inherited-sharing')).toBeNull();

    await addFile(container);
    expect(
      await screen.findByTestId('document-inherited-sharing')
    ).toBeVisible();
  });

  it('asks for sharing conditions when the collection authorization is no longer valid', async () => {
    mockCollectionAuthorization();
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}99`
        ? Promise.resolve({
            ...permissionDetails,
            validationStatus: 'rejected'
          })
        : defaultGet(url)
    );
    const { container } = renderSubmission({ authorizationDocument: null });
    await addFile(container);
    expect(await screen.findByTestId('document-sharing-basis')).toBeVisible();
    expect(
      screen.queryByTestId('document-inherited-sharing')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(messages['documentForm.newFileSharing'])
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('document-submit'));
    expect(apiPutForm).not.toHaveBeenCalled();
  });

  it('allows a collection without authorization and hides file publication choices', async () => {
    renderSubmission({
      type: 'Collection',
      parent: null,
      license: null,
      authorizationDocument: null
    });
    openAdvancedMetadata();
    const rights = screen.getByTestId('collection-publication-rights');
    expect(
      within(rights).getByRole('combobox', {
        name: 'Authorization from authors'
      })
    ).not.toBeRequired();
    expect(screen.queryByTestId('file-dropzone')).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('publication-author-rights')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('publication-authorization')
    ).not.toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.has('authorizationDocument[id]')).toBe(false);
    expect(body.has('option')).toBe(false);
    expect(body.has('files')).toBe(false);
    expect(body.get('authors[0][id]')).toBe('1');
  });

  it.each([false, true])(
    'creates a collection without authors (after starting from an image: %s)',
    async startedFromImage => {
      renderSubmission({}, { isNewDocument: true });
      const collectionType = await screen.findByTestId('document-type-4');
      if (startedFromImage) {
        fireEvent.click(screen.getByTestId('document-type-5'));
        expect(screen.queryByTestId('document-author-persons-1')).toBeNull();
      }
      fireEvent.click(collectionType);
      openAdvancedMetadata();
      const authors = within(screen.getByTestId('document-authors'));
      expect(authors.getByRole('combobox')).not.toBeRequired();
      expect(authors.queryByTestId('document-author-persons-1')).toBeNull();
      fireEvent.change(
        screen.getByTestId('document-title').querySelector('input'),
        { target: { value: 'New collection' } }
      );
      fireEvent.change(
        screen.getByTestId('document-description').querySelector('textarea'),
        { target: { value: 'Collection summary' } }
      );
      const submit = screen.getByTestId('document-submit');
      await waitFor(() => expect(submit).toBeEnabled());
      fireEvent.click(submit);
      await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
      const body = apiPostForm.mock.calls[0][1];
      expect(body.get('authors')).toBe('[]');
      expect(body.get('authorsOrganization')).toBe('[]');
    }
  );

  it('offers to add the current user after an Image → Collection → Image round-trip', async () => {
    renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-5'));
    expect(
      screen.getByRole('button', { name: 'Add me as an author' })
    ).toBeVisible();
    fireEvent.click(screen.getByTestId('document-type-4'));
    expect(
      screen.queryByTestId('document-author-persons-1')
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('document-type-5'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Add me as an author' })
    );
    expect(
      await screen.findByTestId('document-author-persons-1')
    ).toHaveTextContent('Original author');
  });

  it('preserves chosen author credits when creating a collection from an image', async () => {
    const user = userEvent.setup();
    const coAuthor = { id: 2, nickname: 'Co-author', _type: 'persons' };
    apiPost.mockResolvedValue({ results: [coAuthor] });
    renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-5'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Add me as an author' })
    );
    await user.type(
      within(screen.getByTestId('document-authors')).getByRole('combobox'),
      coAuthor.nickname
    );
    await user.click(await screen.findByRole('option', { name: /Co-author/ }));
    await screen.findByTestId('document-author-persons-2');
    fireEvent.click(screen.getByTestId('document-type-4'));
    expect(screen.getByTestId('document-author-persons-1')).toBeInTheDocument();
    expect(screen.getByTestId('document-author-persons-2')).toBeInTheDocument();
    enterTitle('Credited collection');
    fireEvent.change(
      screen.getByTestId('document-description').querySelector('textarea'),
      { target: { value: 'Collection summary' } }
    );
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
    const body = apiPostForm.mock.calls[0][1];
    expect(body.get('type')).toBe('Collection');
    expect(body.get('authors[0][id]')).toBe('1');
    expect(body.get('authors[1][id]')).toBe('2');
  });

  it('waits for the granted license before saving a collection', async () => {
    let resolveGrant;
    const grant = new Promise(resolve => {
      resolveGrant = resolve;
    });
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}99` ? grant : defaultGet(url)
    );
    renderSubmission({
      type: 'Collection',
      parent: null,
      license: null,
      authorizationDocument: null
    });
    await selectAuthorization(permission.title, 'Permission letter');
    expect(apiPost).toHaveBeenCalledWith(quickSearchUrl, {
      query: 'Permission letter',
      entities: ['documents'],
      filter: { type: ['Authorization To Publish'] }
    });
    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeDisabled());
    fireEvent.submit(submit.closest('form'));
    expect(apiPutForm).not.toHaveBeenCalled();
    await act(async () => resolveGrant(permissionDetails));
    expect(
      await screen.findByTestId('authorization-granted-license')
    ).toBeVisible();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('license[id]')).toBe('2');
    expect(body.get('authorizationDocument[id]')).toBe('99');
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    expect(body.has('files')).toBe(false);
  });

  it('finds an authorization through search when attaching a file without a parent', async () => {
    const { container } = renderSubmission({
      type: 'Book',
      parent: null,
      authors: [{ id: 2, nickname: 'Document author' }],
      authorizationDocument: null,
      license: null
    });
    await addFile(container);
    selectSharingBasis('publication-authorization');
    const helpButton = screen.getByRole('button', { name: /help me choose/ });
    const authorization = screen.getByTestId('authorization-document-search');
    expect(helpButton.compareDocumentPosition(authorization)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    await selectAuthorization();
    expect(
      await screen.findByTestId('authorization-granted-license')
    ).toBeVisible();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('authorizationDocument[id]')).toBe('99');
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
  });

  it('can clear an unsaved collection authorization even after changing types', async () => {
    renderSubmission({
      type: 'Collection',
      parent: null,
      license: null,
      authorizationDocument: null
    });
    await selectAuthorization();
    await screen.findByTestId('authorization-granted-license');
    fireEvent.click(await screen.findByTestId('document-type-5'));
    await waitFor(() =>
      expect(screen.getByTestId('file-dropzone')).toHaveAttribute(
        'aria-disabled',
        'false'
      )
    );
    fireEvent.click(screen.getByTestId('document-type-4'));
    fireEvent.click(
      within(screen.getByTestId('collection-publication-rights')).getByRole(
        'button',
        { name: 'Remove' }
      )
    );
    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeEnabled());
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    expect(apiPutForm.mock.calls[0][1].has('authorizationDocument[id]')).toBe(
      false
    );
    expect(apiPutForm.mock.calls[0][1].has('option')).toBe(false);
    expect(apiPutForm.mock.calls[0][1].has('license[id]')).toBe(false);
  });

  it('does not submit a file license when converting an unauthorized document to a collection', async () => {
    renderSubmission({
      type: 'Image',
      parent: null,
      authorizationDocument: null,
      option: LICENSE_IN_FILE,
      license: ccBy
    });
    fireEvent.click(await screen.findByTestId('document-type-4'));
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('type')).toBe('Collection');
    expect(body.has('license[id]')).toBe(false);
    expect(body.has('option')).toBe(false);
  });

  it('restores the issue parent and publication choices after visiting Collection', async () => {
    renderSubmission({ license: ccBy, authorizationDocument: null });
    fireEvent.click(await screen.findByTestId('document-type-4'));
    expect(
      screen.queryByTestId('document-parent-search')
    ).not.toBeInTheDocument();
    openAdvancedMetadata();
    await selectAuthorization();
    await screen.findByTestId('authorization-granted-license');
    fireEvent.click(screen.getByTestId('document-type-3'));
    expect(screen.getByTestId('document-parent-search')).toHaveValue(
      'Collection'
    );
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('parent[id]')).toBe('41');
    expect(body.get('license[id]')).toBe('2');
    expect(body.has('authorizationDocument[id]')).toBe(false);
  });

  it('resets the prefilled issue title for Collection and restores it with the parent', async () => {
    const getFormData = apiGet.getMockImplementation();
    apiGet.mockImplementation(async url =>
      url === `${getDocumentDetailsUrl}41`
        ? initialDocument.parent
        : getFormData(url)
    );
    apiPost.mockResolvedValue({ results: [initialDocument.parent] });
    const user = userEvent.setup();
    renderSubmission({}, { isNewDocument: true });

    await user.click(await screen.findByTestId('document-type-3'));
    await user.type(screen.getByTestId('document-parent-search'), 'Coll');
    await user.click(await screen.findByRole('option', { name: /Collection/ }));
    const title = () =>
      screen.getByTestId('document-title').querySelector('input');
    await waitFor(() => expect(title()).toHaveValue('Collection'));

    await user.click(screen.getByTestId('document-type-4'));
    expect(title()).toHaveValue('');
    await user.click(screen.getByTestId('document-type-3'));
    expect(title()).toHaveValue('Collection');
    expect(screen.getByTestId('document-parent-search')).toHaveValue(
      'Collection'
    );

    await user.clear(title());
    await user.type(title(), 'Custom issue title');
    await user.click(screen.getByTestId('document-type-4'));
    expect(title()).toHaveValue('Custom issue title');
  });

  it('blocks a linked collection when its granted license cannot be resolved', async () => {
    const getFormData = apiGet.getMockImplementation();
    apiGet.mockImplementation(async url => {
      if (url === getLicensesUrl) throw new Error('Licenses unavailable');
      return getFormData(url);
    });
    const { queryClient } = renderSubmission({
      type: 'Collection',
      parent: null
    });
    openAdvancedMetadata();
    await waitFor(() =>
      expect(queryClient.getQueryState(referenceKeys.licenses())?.status).toBe(
        'error'
      )
    );
    expect(
      await screen.findByText(
        messages['documentForm.unavailableGrantedLicense']
      )
    ).toBeVisible();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    const submit = screen.getByTestId('document-submit');
    fireEvent.click(submit);
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    expect(apiPutForm).not.toHaveBeenCalled();
  });

  it('preserves stored collection rights and permits replacement but not removal', async () => {
    const replacement = { id: 100, title: 'Replacement permission' };
    apiPost.mockResolvedValue({ results: [replacement] });
    renderSubmission({ type: 'Collection', parent: null });
    const rights = screen.getByTestId('collection-publication-rights');
    expect(
      within(rights).queryByRole('button', { name: 'Remove' })
    ).not.toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeEnabled());
    await selectAuthorization(replacement.title);
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('authorizationDocument[id]')).toBe('100');
    expect(body.get('license[id]')).toBe('1');
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    expect(body.has('files')).toBe(false);
  });

  it('preserves collection rights and replacements across file publication choices', async () => {
    const replacement = { id: 100, title: 'Replacement permission' };
    apiPost.mockResolvedValue({ results: [replacement] });
    const { container } = renderSubmission({
      type: 'Collection',
      parent: null
    });
    await selectAuthorization(replacement.title);
    fireEvent.click(await screen.findByTestId('document-type-6'));
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-submit'));
    expect(apiPutForm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('document-type-4'));
    expect(
      screen.getByText(/Remove files this type cannot accept/)
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Remove issue.pdf' }));
    const rights = within(screen.getByTestId('collection-publication-rights'));
    expect(rights.getByText(replacement.title)).toBeVisible();
    expect(
      rights.queryByRole('button', { name: 'Remove' })
    ).not.toBeInTheDocument();
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('authorizationDocument[id]')).toBe('100');
    expect(body.get('license[id]')).toBe('1');
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    expect(body.has('files')).toBe(false);
  });

  it.each([
    ['creation', true],
    ['update', false]
  ])(
    'does not reuse an automatic file license for collection rights on %s',
    async (_label, isNewDocument) => {
      renderSubmission(
        {
          type: 'Collection',
          parent: null,
          authorizationDocument: null,
          license: null
        },
        { isNewDocument }
      );
      fireEvent.click(await screen.findByTestId('document-type-5'));
      await waitFor(() =>
        expect(screen.getByTestId('file-dropzone')).toHaveAttribute(
          'aria-disabled',
          'false'
        )
      );
      fireEvent.click(screen.getByTestId('document-type-4'));
      if (isNewDocument) {
        fireEvent.change(
          screen.getByTestId('document-title').querySelector('input'),
          { target: { value: 'New collection' } }
        );
        fireEvent.change(
          screen.getByTestId('document-description').querySelector('textarea'),
          { target: { value: 'Collection summary' } }
        );
      }
      await selectAuthorization();
      const submit = screen.getByTestId('document-submit');
      await screen.findByTestId('authorization-granted-license');
      expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
      await waitFor(() => expect(submit).toBeEnabled());
      fireEvent.click(submit);
      const api = isNewDocument ? apiPostForm : apiPutForm;
      await waitFor(() => expect(api).toHaveBeenCalledOnce());
      const body = api.mock.calls[0][1];
      expect(body.get('license[id]')).toBe('2');
      expect(body.get('authorizationDocument[id]')).toBe('99');
      expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    }
  );

  it('preserves the existing photo date when saving other metadata', async () => {
    renderSubmission({
      type: 'Image',
      parent: null,
      datePublication: '2005-04-12',
      files: [{ id: 9, fileName: 'photo.jpg', completePath: '/photo.jpg' }]
    });
    const submit = screen.getByRole('button', { name: 'Update' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const [, body] = apiPutForm.mock.calls[0];
    expect(body.get('datePublication')).toBe('2005-04-12');
  });

  it('blocks submission while the existing license is being resolved', async () => {
    let resolveLicenses;
    const licenses = new Promise(resolve => {
      resolveLicenses = resolve;
    });
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === getLicensesUrl ? licenses : defaultGet(url)
    );
    const { container } = renderSubmission();
    await addFile(container);
    const submit = screen.getByRole('button', { name: 'Update' });
    expect(submit).toBeDisabled();
    // The submit handler must also reject attempts that bypass the button.
    fireEvent.submit(submit.closest('form'));
    expect(apiPutForm).not.toHaveBeenCalled();
    await act(async () => resolveLicenses({ licenses: [ccBy, ccBySa] }));
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledTimes(1));
    expect(apiPutForm.mock.calls[0][1].get('license[id]')).toBe('2');
  });

  it.each([false, true])(
    'refreshes the granted license on edit (existing attachment: %s)',
    async hasExistingFile => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(documentKeys.detail(99), permissionDetails);
      let resolveGrant;
      const grant = new Promise(resolve => {
        resolveGrant = resolve;
      });
      const defaultGet = apiGet.getMockImplementation();
      apiGet.mockImplementation(url =>
        url === `${getDocumentDetailsUrl}99` ? grant : defaultGet(url)
      );
      renderSubmission(
        {
          license: ccBy.name,
          files: hasExistingFile ? [{ id: 10, fileName: 'issue.pdf' }] : []
        },
        { queryClient }
      );
      const submit = screen.getByTestId('document-submit');
      expect(submit).toBeDisabled();
      fireEvent.submit(submit.closest('form'));
      expect(apiPutForm).not.toHaveBeenCalled();

      await act(async () =>
        resolveGrant({ ...permissionDetails, license: ccBySa.name })
      );
      const readOnly = await screen.findByTestId(
        'authorization-granted-license'
      );
      expect(
        within(readOnly).getByRole('img', { name: ccBySa.name })
      ).toBeVisible();
      expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
      await waitFor(() => expect(submit).toBeEnabled());
      fireEvent.click(submit);
      await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
      const body = apiPutForm.mock.calls[0][1];
      expect(body.get('license[id]')).toBe('1');
      expect(body.get('authorizationDocument[id]')).toBe('99');
    }
  );

  it('keeps a valid saved license when editing an inconsistent rights-holder record', async () => {
    const { container } = renderSubmission({
      license: 'CC-BY',
      option: AUTHORIZATION_FROM_AUTHOR,
      authorizationDocument: null
    });
    await addFile(container);
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    expect(apiPutForm.mock.calls[0][1].get('license[id]')).toBe('2');
  });

  it('focuses the missing title and describes the error on submit', async () => {
    renderSubmission({ title: '' });
    const submit = screen.getByTestId('document-submit');
    const title = screen.getByTestId('document-title').querySelector('input');
    expect(submit).toBeEnabled();
    expect(screen.queryByText('A title is required.')).not.toBeInTheDocument();
    fireEvent.click(submit);
    expect(apiPutForm).not.toHaveBeenCalled();
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription('A title is required.');
    enterTitle('Issue 42');
    await waitFor(() => expect(submit).toBeEnabled());
    expect(screen.queryByText('A title is required.')).not.toBeInTheDocument();
  });

  it('applies CC-BY-SA when switching from a file license to declaring publication rights', async () => {
    const { container } = renderSubmission({
      option: LICENSE_IN_FILE,
      authorizationDocument: null
    });
    await addFile(container);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled()
    );
    selectSharingBasis('publication-author-rights');
    expect(screen.getByTestId('document-license')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledTimes(1));
    expect(apiPutForm.mock.calls[0][1].get('license[id]')).toBe('1');
  });

  it('requires correction for a missing saved license instead of silently choosing CC BY-SA', async () => {
    const { container } = renderSubmission({
      license: null,
      authorizationDocument: null,
      option: LICENSE_IN_FILE
    });
    await addFile(container);
    const submit = screen.getByTestId('document-submit');
    fireEvent.click(submit);
    expect(apiPutForm).not.toHaveBeenCalled();
    expect(await screen.findByText('Select a license')).toBeVisible();
    await selectLicense(2);
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    expect(apiPutForm.mock.calls[0][1].get('license[id]')).toBe('2');
  });

  it('starts with CC BY-SA and saves the author’s chosen license directly', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-6'));
    await addFile(container);
    enterTitle('My cave book');
    expect(screen.queryByTestId('document-authors')).not.toBeInTheDocument();
    expect(
      screen.queryByText('How can these files be shared?')
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Me' }));
    expect(
      within(screen.getByTestId('document-author-persons-1')).getByRole('img', {
        name: messages.Caver
      })
    ).toBeVisible();
    expect(
      await within(screen.getByTestId('document-license')).findByRole('img', {
        name: 'CC-BY-SA'
      })
    ).toBeVisible();
    expect(
      screen.queryByTestId('publication-author-rights')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: messages['documentForm.existingPermission']
      })
    ).not.toBeInTheDocument();
    const submit = screen.getByTestId('document-submit');
    await waitFor(() => expect(submit).toBeEnabled());
    await selectLicense(2);
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
    const body = apiPostForm.mock.calls[0][1];
    expect(body.get('authors[0][id]')).toBe('1');
    expect(body.get('option')).toBe(AUTHORIZATION_FROM_AUTHOR);
    expect(body.get('license[id]')).toBe('2');
  });

  it('shows the authors field and its actions whenever there are no files', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-6'));
    expect(screen.queryByTestId('document-author-me')).not.toBeInTheDocument();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Authors' })).toBeVisible();
    expect(screen.getByTestId('document-authors')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: 'Add me as an author' })
    );
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-author-me'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove issue.pdf' }));
    expect(screen.queryByTestId('document-author-me')).not.toBeInTheDocument();
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    expect(screen.getByTestId('document-author-persons-1')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Unknown author' })
    ).toBeVisible();
  });

  it('drops the self-publishing choice when switching to another author', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-6'));
    enterTitle('A cave book');
    await addFile(container);
    fireEvent.click(screen.getByTestId('document-author-me'));
    await selectLicense(2);
    fireEvent.click(screen.getByTestId('document-author-other'));
    expect(screen.queryByTestId('document-license')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('document-submit'));
    expect(apiPostForm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('publication-license-in-file'));
    expect(
      within(screen.getByTestId('document-license')).queryByRole('img')
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('document-author-me'));
    expect(
      await within(screen.getByTestId('document-license')).findByRole('img', {
        name: 'CC-BY-SA'
      })
    ).toBeVisible();
  });

  it('opens sharing help by keyboard and requires an explicit license for a third-party file', async () => {
    const { container } = renderSubmission({}, { isNewDocument: true });
    fireEvent.click(await screen.findByTestId('document-type-6'));
    await addFile(container);
    enterTitle('A cave book');
    fireEvent.click(
      screen.getByRole('radio', { name: 'Another person or organization' })
    );
    expect(
      screen.queryByTestId('publication-author-rights')
    ).not.toBeInTheDocument();
    expect(
      within(
        screen.getByRole('radiogroup', { name: /How can these files/ })
      ).getAllByRole('radio')
    ).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Unknown author' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Unknown author' }));
    expect(
      within(screen.getByTestId('document-author-persons-33')).getByRole(
        'img',
        {
          name: messages.Author
        }
      )
    ).toBeVisible();
    const helpButton = screen.getByRole('button', { name: /help me choose/ });
    expect(helpButton).toHaveAttribute('aria-expanded', 'false');
    const user = userEvent.setup();
    helpButton.focus();
    await user.keyboard('{Enter}');
    const guidance = await screen.findByRole('dialog', {
      name: /help me choose/
    });
    expect(guidance).toHaveTextContent(/check with the rights holder/);
    expect(helpButton).toHaveAttribute('aria-expanded', 'true');
    expect(apiPostForm).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(guidance).not.toBeInTheDocument());
    expect(helpButton).toHaveFocus();
    fireEvent.click(screen.getByTestId('document-submit'));
    expect(apiPostForm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('publication-license-in-file'));
    const license = screen.getByTestId('document-license');
    expect(helpButton.compareDocumentPosition(license)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    fireEvent.click(screen.getByTestId('document-submit'));
    expect(apiPostForm).not.toHaveBeenCalled();
    await selectLicense(2);
    fireEvent.click(screen.getByTestId('document-submit'));
    await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
    const body = apiPostForm.mock.calls[0][1];
    expect(body.get('authors[0][id]')).toBe('33');
    expect(body.get('option')).toBe(LICENSE_IN_FILE);
    expect(body.get('license[id]')).toBe('2');
    expect(body.has('authorizationDocument[id]')).toBe(false);
  });

  it('replaces all credited people and organizations with a single fallback author', async () => {
    renderSubmission({
      type: 'Book',
      parent: null,
      license: null,
      authorizationDocument: null,
      authorsOrganization: [
        { id: 7, name: 'Speleology association', type: 'SPELEOLOGY' }
      ]
    });
    expect(screen.getByTestId('document-author-persons-1')).toBeVisible();
    expect(screen.getByTestId('document-author-organizations-7')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Unknown author' }));
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Multiple unknown authors' })
    );

    expect(
      screen.queryByTestId('document-author-persons-1')
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('document-author-organizations-7')
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('document-author-persons-41378')
    ).toHaveTextContent('Multiple unknown authors');
    expect(
      within(screen.getByTestId('document-author-persons-41378')).getByRole(
        'img',
        {
          name: messages.Author
        }
      )
    ).toBeVisible();
    fireEvent.click(screen.getByTestId('document-submit'));
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('authors[0][id]')).toBe('41378');
    expect(body.has('authors[1][id]')).toBe(false);
    expect(body.get('authorsOrganization')).toBe('[]');
  });

  it('shows the caver icon when adding the signed-in user from the author field', () => {
    renderSubmission({ type: 'Book', authors: [] });
    fireEvent.click(
      screen.getByRole('button', { name: 'Add me as an author' })
    );
    expect(
      within(screen.getByTestId('document-author-persons-1')).getByRole('img', {
        name: messages.Caver
      })
    ).toBeVisible();
  });

  it('can remove a proposed authorization that has never been published', async () => {
    const { container } = renderSubmission(
      {},
      {
        persistedDocument: { ...initialDocument, authorizationDocument: null }
      }
    );
    await addFile(container);
    selectSharingBasis('publication-license-in-file');
    await selectLicense(2);
    fireEvent.click(screen.getByTestId('document-submit'));
    await waitFor(() => expect(apiPutForm).toHaveBeenCalledOnce());
    const body = apiPutForm.mock.calls[0][1];
    expect(body.get('option')).toBe(LICENSE_IN_FILE);
    expect(body.has('authorizationDocument[id]')).toBe(false);
  });
});
