import { StrictMode, useContext } from 'react';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { apiGet, apiPost, apiPostForm, apiPut } from '@/api/client';
import {
  associateDocumentToEntranceUrl,
  getDocumentDetailsUrl,
  getEntranceUrl,
  pointUrl,
  pointDocumentUrl
} from '@/conf/apiRoutes';
import { renderWithProviders } from '@/test/renderWithProviders';
import {
  getPendingEntrancePhoto,
  stageEntrancePhoto
} from '@/utils/pendingEntrancePhoto';
import { DocumentFormContext } from '@/components/appli/EntitiesForm/Document/Provider';
import {
  DOCUMENT_AUTHORIZE_TO_PUBLISH,
  IS_NEW
} from '@/components/appli/EntitiesForm/Document/formElements/AddFileForm/FileHelpers';
import messages from '@/../public/lang/en.json';
import AddDocument from './AddDocument';

const FormState = () => {
  const { document, isNewDocument, updateAttribute } =
    useContext(DocumentFormContext);
  return (
    <>
      <output data-testid="state">
        {JSON.stringify({ ...document, isNewDocument })}
      </output>
      <button
        type="button"
        onClick={() =>
          updateAttribute('editor', { id: 22, name: 'My publisher' })
        }>
        Change publisher
      </button>
    </>
  );
};

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPostForm: vi.fn(),
  apiGetWithRange: vi.fn(),
  apiPutForm: vi.fn(),
  apiDelete: vi.fn(),
  apiPut: vi.fn()
}));

// Observe the real form state without replacing its selector or submission flow.
vi.mock('@/components/common/Layouts/Fixed/FixedContent', () => ({
  default: ({ title, content }) => (
    <main>
      <h1>{title}</h1>
      {content}
      <FormState />
    </main>
  )
}));
vi.mock('@mui/icons-material', () => {
  const Icon = () => null;
  return {
    Article: Icon,
    ChevronLeft: Icon,
    ChevronRight: Icon,
    EventAvailable: Icon,
    Image: Icon,
    InsertDriveFile: Icon,
    PictureAsPdf: Icon,
    TableChart: Icon,
    ZoomIn: Icon,
    ZoomOut: Icon
  };
});

const license = { id: 2, name: 'CC-BY' };
const permission = { id: 90, title: 'Publication permission' };
const parent = {
  id: 10,
  type: 'Issue',
  title: 'Test journal',
  mainLanguage: 'fra',
  license: 'CC-BY',
  datePublication: '2025-03-01',
  editor: { id: 20, name: 'Publisher' },
  library: { id: 21, name: 'Library' },
  authorizationDocument: permission,
  option: DOCUMENT_AUTHORIZE_TO_PUBLISH
};
const replacement = {
  id: 11,
  title: 'Replacement issue',
  type: 'Issue',
  mainLanguage: 'eng'
};

const state = () => JSON.parse(screen.getByTestId('state').textContent);
const parentInput = () =>
  screen.getByTestId('document-parent').querySelector('input');
const clearParent = async user => {
  await user.click(parentInput());
  await user.click(
    within(screen.getByTestId('document-parent')).getByRole('button', {
      name: 'Clear'
    })
  );
};
const renderPage = (
  url = '/ui/entity/add/document?type=Article&parentId=10'
) => {
  const router = createMemoryRouter(
    [{ path: '/ui/entity/add/document', element: <AddDocument /> }],
    { initialEntries: [url] }
  );
  const result = renderWithProviders(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
    {
      messages,
      preloadedState: {
        login: {
          authTokenDecoded: {
            id: 1,
            nickname: 'Caver',
            groups: [{ name: 'User' }],
            exp: Date.now() / 1000 + 3600
          }
        }
      }
    }
  );
  return { ...result, router };
};

beforeEach(() => {
  vi.clearAllMocks();
  apiGet.mockImplementation(async url => {
    if (url === `${getDocumentDetailsUrl}10`) return parent;
    if (url === `${getDocumentDetailsUrl}11`) return replacement;
    if (url === `${getDocumentDetailsUrl}90`) {
      return {
        ...permission,
        type: 'Authorization To Publish',
        isValidated: true,
        license: license.name
      };
    }
    return {
      languages: [
        { id: 'fra', part1: 'fr', refName: 'French' },
        { id: 'eng', part1: 'en', refName: 'English' }
      ],
      licenses: [license],
      documentTypes: [
        { id: 1, name: 'Collection' },
        { id: 2, name: 'Issue' },
        { id: 3, name: 'Article' },
        { id: 4, name: 'Report' },
        { id: 5, name: 'Image' }
      ],
      fileFormats: [],
      identifierTypes: [],
      subjects: []
    };
  });
  apiPost.mockImplementation(async (_url, body) => ({
    results: body?.entities?.includes('persons')
      ? [
          {
            id: 2,
            name: 'Test author',
            nickname: 'Test author',
            _type: 'persons',
            type: 'AUTHOR'
          }
        ]
      : [parent, replacement]
  }));
});

it('opens a captured photo draft once and lets the user change its author', async () => {
  const originalGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === `${getEntranceUrl}30`
      ? Promise.resolve({ id: 30, name: 'Test entrance' })
      : originalGet(url)
  );
  const file = new File(['image'], 'entrance.jpg', { type: 'image/jpeg' });
  const token = stageEntrancePhoto(30, {
    file,
    fileName: file.name,
    state: IS_NEW
  });
  const { router } = renderPage({
    pathname: '/ui/entity/add/document',
    search: '?entranceId=30&type=Image',
    state: { entrancePhotoToken: token }
  });

  expect(await screen.findByTestId('selected-file-entrance.jpg')).toBeVisible();
  expect(screen.getByTestId('document-author-me')).toBeChecked();
  expect(state()).toMatchObject({
    type: 'Image',
    authors: [{ id: 1, nickname: 'Caver' }],
    datePublication: ''
  });
  expect(getPendingEntrancePhoto(token, 30)).toBeNull();
  await userEvent.click(screen.getByTestId('document-author-other'));
  expect(state().authors).toEqual([]);
  expect(screen.getByTestId('selected-file-entrance.jpg')).toBeVisible();

  await act(async () =>
    router.navigate('/ui/entity/add/document?entranceId=30&type=Image', {
      state: { entrancePhotoToken: token }
    })
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(state().files).toEqual([]));
  expect(state().type).toBe('Image');
});

it('protects the draft on navigation and reload', async () => {
  const { router } = renderPage();
  await screen.findByRole('heading', {
    name: 'Add an article to Test journal'
  });
  const title = screen.getByTestId('document-title').querySelector('input');
  fireEvent.change(title, { target: { value: 'My draft' } });
  const unload = new Event('beforeunload', { cancelable: true });
  expect(window.dispatchEvent(unload)).toBe(false);

  await act(async () => router.navigate('/ui/entity/add/document'));
  await userEvent.click(
    await screen.findByRole('button', { name: 'Keep editing' })
  );
  expect(title).toHaveValue('My draft');
});

it.each([
  ['entrance', `${getEntranceUrl}30`, associateDocumentToEntranceUrl(30, 42)],
  ['point', pointUrl(30), pointDocumentUrl(30, 42)],
  ['point', pointUrl(30), pointDocumentUrl(30, 42), true]
])(
  'retries only the failed %s association without recreating the document (case %#)',
  async (type, targetUrl, linkUrl, withEntrance = false) => {
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === targetUrl || (withEntrance && url === `${getEntranceUrl}30`)
        ? Promise.resolve({
            id: 30,
            name: 'Test entrance',
            label: 'Test point'
          })
        : originalGet(url)
    );
    apiPostForm.mockResolvedValueOnce({ document: { id: 42 } });
    let shouldFail = true;
    apiPut.mockImplementation(async url => {
      if (url === linkUrl && shouldFail) {
        shouldFail = false;
        throw Object.assign(new Error('Unavailable'), { status: 503 });
      }
      return {};
    });

    const extra = withEntrance ? '&entranceId=30' : '';
    renderPage(`/ui/entity/add/document?${type}Id=30${extra}`);
    const user = userEvent.setup();
    await screen.findByText(
      new RegExp(`This document will be linked to ${type}`)
    );
    await user.click(screen.getByTestId('document-other-types-toggle'));
    await user.click(screen.getByTestId('document-type-1'));
    fireEvent.change(
      screen.getByTestId('document-title').querySelector('input'),
      {
        target: { value: 'Collection for test entrance' }
      }
    );
    await user.click(screen.getByTestId('document-submit'));
    expect(
      await screen.findByText(
        `The document was submitted, but it could not be linked to the ${type}.`
      )
    ).toBeVisible();
    const retry = screen.getByRole('button', { name: 'Retry' });
    expect(retry).toHaveClass('MuiButton-contained');
    expect(
      screen.getByRole('link', { name: 'Open submitted document' })
    ).toHaveClass('MuiButton-outlined');
    expect(screen.getByRole('button', { name: 'Finish' })).toHaveClass(
      'MuiButton-outlined'
    );
    await user.click(retry);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Finish' })).toHaveClass(
        'MuiButton-contained'
      )
    );
    expect(apiPostForm).toHaveBeenCalledOnce();
    const urls = apiPut.mock.calls.map(([url]) => url);
    expect(urls.filter(url => url === linkUrl)).toHaveLength(2);
    expect(urls.filter(url => url !== linkUrl)).toEqual(
      withEntrance ? [associateDocumentToEntranceUrl(30, 42)] : []
    );
  }
);

it('blocks submission for an unavailable point until the user explicitly skips linking', async () => {
  const originalGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === pointUrl(30)
      ? Promise.reject(Object.assign(new Error('Missing'), { status: 404 }))
      : originalGet(url)
  );
  apiPostForm.mockResolvedValueOnce({ document: { id: 42 } });
  renderPage('/ui/entity/add/document?pointId=30');
  const user = userEvent.setup();
  await screen.findByText(messages['documentForm.pointUnavailable']);
  await user.click(screen.getByTestId('document-other-types-toggle'));
  await user.click(screen.getByTestId('document-type-1'));
  fireEvent.change(
    screen.getByTestId('document-title').querySelector('input'),
    {
      target: { value: 'New collection' }
    }
  );
  expect(screen.getByTestId('document-submit')).toBeDisabled();
  await user.click(
    screen.getByRole('button', { name: 'Continue without linking' })
  );
  await user.click(screen.getByTestId('document-submit'));
  await screen.findByRole('button', { name: 'Finish' });
  expect(apiPostForm).toHaveBeenCalledOnce();
  expect(apiPut).not.toHaveBeenCalled();
});

it.each([
  ['Article', 'article'],
  ['Issue', 'issue']
])(
  'initializes a new %s once and matches manual parent inheritance',
  async (type, label) => {
    const selectedParent = {
      ...parent,
      type: type === 'Issue' ? 'Collection' : 'Issue'
    };
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10`
        ? Promise.resolve(selectedParent)
        : originalGet(url)
    );
    apiPost.mockResolvedValue({ results: [selectedParent, replacement] });
    const { router } = renderPage(
      `/ui/entity/add/document?type=${type}&parentId=10`
    );
    await screen.findByRole('heading', {
      name: `Add an ${label} to Test journal`
    });
    await waitFor(() => expect(state().license).toEqual(license));
    expect(state().authorizationDocument).toEqual(permission);
    const inherited = state();
    expect(inherited).toMatchObject({
      type,
      id: null,
      isNewDocument: true,
      title: type === 'Issue' ? parent.title : '',
      description: '',
      datePublication: type === 'Article' ? parent.datePublication : '',
      mainLanguage: 'fra',
      mainLanguageName: 'French',
      license,
      editor: parent.editor,
      library: parent.library,
      parent: { id: 10, title: parent.title }
    });
    expect(apiPostForm).not.toHaveBeenCalled();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Change publisher' }));
    expect(state().editor.name).toBe('My publisher');
    await act(async () => router.navigate('/ui/entity/add/document'));
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(state()).toMatchObject({
      type: -1,
      parent: null,
      editor: null,
      title: ''
    });
    await user.click(
      await screen.findByTestId(`document-type-${type === 'Article' ? 3 : 2}`)
    );
    await user.type(parentInput(), 'Test');
    await user.click(
      await screen.findByRole('option', { name: /Test journal/ })
    );
    await waitFor(() => expect(state().license).toEqual(license));
    expect(state()).toMatchObject(inherited);
  }
);

it.each(['clear', 'replace', 'type', 'edit', 'generic'])(
  'ignores obsolete initialization after %s during delayed loading',
  async action => {
    let resolveParent;
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10`
        ? new Promise(resolve => {
            resolveParent = resolve;
          })
        : originalGet(url)
    );
    const { router } = renderPage();
    await waitFor(() => expect(resolveParent).toBeDefined());
    const user = userEvent.setup();
    if (action === 'clear') await clearParent(user);
    if (action === 'replace') {
      await user.type(parentInput(), 'Replacement');
      await user.click(
        await screen.findByRole('option', { name: /Replacement issue/ })
      );
      await waitFor(() => expect(state().parent.id).toBe(11));
    }
    if (action === 'type')
      await user.click(await screen.findByTestId('document-type-4'));
    if (action === 'edit') {
      await user.click(
        screen.getByRole('button', { name: 'Change publisher' })
      );
      fireEvent.change(
        screen.getByTestId('document-title').querySelector('input'),
        { target: { value: 'My article' } }
      );
    }
    if (action === 'generic')
      await act(async () => router.navigate('/ui/entity/add/document'));
    await act(async () => resolveParent(parent));
    if (action === 'edit') {
      await waitFor(() =>
        expect(state().authorizationDocument).toEqual(permission)
      );
      expect(state()).toMatchObject({
        title: 'My article',
        editor: { name: 'My publisher' }
      });
    } else {
      expect(state().authorizationDocument).toBeNull();
      expect(state().editor).toBeNull();
      expect(state().parent?.id ?? null).toBe(action === 'replace' ? 11 : null);
    }
  }
);

it.each(['untouched', 'custom', 'cleared'])(
  'preserves %s issue-title edits while the collection loads',
  async action => {
    const pending = Promise.withResolvers();
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10` ? pending.promise : originalGet(url)
    );
    renderPage('/ui/entity/add/document?type=Issue&parentId=10');
    const title = screen.getByTestId('document-title').querySelector('input');
    if (action !== 'untouched') {
      fireEvent.change(title, { target: { value: 'My issue' } });
      if (action === 'cleared')
        fireEvent.change(title, { target: { value: '' } });
    }
    await act(async () => pending.resolve({ ...parent, type: 'Collection' }));
    await waitFor(() => expect(state().parent?.title).toBe(parent.title));
    const expected = {
      untouched: parent.title,
      custom: 'My issue',
      cleared: ''
    };
    expect(title).toHaveValue(expected[action]);
  }
);

it.each([false, true])(
  'updates only the untouched collection prefill when choosing another collection (custom: %s)',
  async hasCustomTitle => {
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(async url => {
      const result = await originalGet(url);
      return [10, 11].some(id => url === `${getDocumentDetailsUrl}${id}`)
        ? { ...result, type: 'Collection' }
        : result;
    });
    apiPost.mockResolvedValue({
      results: [{ ...replacement, type: 'Collection' }]
    });
    renderPage('/ui/entity/add/document?type=Issue&parentId=10');
    const title = screen.getByTestId('document-title').querySelector('input');
    await waitFor(() => expect(title).toHaveValue(parent.title));
    if (hasCustomTitle) {
      fireEvent.change(title, { target: { value: `${parent.title} - 42` } });
    }
    const user = userEvent.setup();
    await clearParent(user);
    expect(title).toHaveValue(hasCustomTitle ? `${parent.title} - 42` : '');
    await user.type(parentInput(), 'Replacement');
    await user.click(
      await screen.findByRole('option', { name: /Replacement issue/ })
    );
    await waitFor(() => expect(state().parent?.title).toBe(replacement.title));
    expect(title).toHaveValue(
      hasCustomTitle ? `${parent.title} - 42` : replacement.title
    );
  }
);

it.each(['untouched', 'custom', 'cleared'])(
  'clears only an untouched issue prefill when switching to Article (%s)',
  async action => {
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10`
        ? Promise.resolve({ ...parent, type: 'Collection' })
        : originalGet(url)
    );
    renderPage('/ui/entity/add/document?type=Issue&parentId=10');
    const title = screen.getByTestId('document-title').querySelector('input');
    await waitFor(() => expect(title).toHaveValue(parent.title));
    if (action !== 'untouched') {
      fireEvent.change(title, {
        target: { value: action === 'custom' ? `${parent.title} - 42` : '' }
      });
    }
    await userEvent.setup().click(screen.getByTestId('document-type-3'));
    expect(state().type).toBe('Article');
    expect(title).toHaveValue(
      action === 'custom' ? `${parent.title} - 42` : ''
    );
  }
);

it('resolves reference data before inheriting and never replays initialization on refetch', async () => {
  let resolveLicenses;
  const originalGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url.includes('/licenses')
      ? new Promise(resolve => {
          resolveLicenses = resolve;
        })
      : originalGet(url)
  );
  const { queryClient } = renderPage();
  await waitFor(() => expect(resolveLicenses).toBeDefined());
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Change publisher' }));
  await act(async () => resolveLicenses({ licenses: [license] }));
  await waitFor(() => expect(state().license).toEqual(license));
  expect(state().editor.name).toBe('My publisher');
  expect(
    apiGet.mock.calls.filter(([url]) => url === `${getDocumentDetailsUrl}10`)
  ).toHaveLength(1);
  apiGet.mockImplementation(originalGet);
  await act(async () => queryClient.invalidateQueries());
  expect(state().editor.name).toBe('My publisher');
  expect(state().parent).toMatchObject({ id: 10, title: parent.title });
});

it('ignores a late authorization response after clearing the contextual parent', async () => {
  let resolvePermission;
  const originalGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}90`
      ? new Promise(resolve => {
          resolvePermission = resolve;
        })
      : originalGet(url)
  );
  renderPage();
  await waitFor(() => expect(resolvePermission).toBeDefined());
  await clearParent(userEvent.setup());
  await act(async () => resolvePermission(permission));
  expect(state().parent).toBeNull();
  expect(state().authorizationDocument).toBeNull();
});

const fillRequiredFields = async user => {
  fireEvent.change(
    screen.getByTestId('document-title').querySelector('input'),
    { target: { value: 'My article' } }
  );
  fireEvent.change(document.querySelector('textarea'), {
    target: { value: 'An article summary' }
  });
  await user.type(
    screen.getByTestId('document-authors').querySelector('input'),
    'Test'
  );
  await user.click(await screen.findByRole('option', { name: /Test author/ }));
};

it.each([404, 403, 'network'])(
  'clears an unresolved contextual parent on %s and allows a replacement',
  async status => {
    const pending = Promise.withResolvers();
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10` ? pending.promise : originalGet(url)
    );
    renderPage();
    const user = userEvent.setup();
    await waitFor(() => expect(state().parent?.id).toBe(10));
    await fillRequiredFields(user);
    // An invisible URL ID must not enable submission while still loading.
    const submit = screen.getByTestId('document-submit');
    expect(submit).toBeDisabled();
    await act(async () =>
      pending.reject(Object.assign(new Error(String(status)), { status }))
    );
    await waitFor(() => expect(state().parent).toBeNull());
    expect(parentInput()).toHaveValue('');
    expect(parentInput()).toBeRequired();
    expect(
      screen.getByText(
        status === 'network'
          ? 'Could not load the parent document. Retry or select another one.'
          : 'This parent document is unavailable. Select another one.'
      )
    ).toBeVisible();
    await user.click(submit);
    expect(apiPostForm).not.toHaveBeenCalled();

    await user.type(parentInput(), 'Replacement');
    await user.click(
      await screen.findByRole('option', { name: /Replacement issue/ })
    );
    await waitFor(() => expect(submit).toBeEnabled());
    expect(state().parent).toMatchObject({
      id: 11,
      title: replacement.title
    });
  }
);

it.each([
  ['Article', 'Collection', false],
  ['Article', 'Book', false],
  ['Issue', 'Issue', false],
  ['Article', 'Issue', true],
  ['Issue', 'Collection', true]
])(
  'rejects a contextual %s parent of type %s (deleted: %s) before inheritance',
  async (type, parentType, isDeleted) => {
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10`
        ? Promise.resolve({ ...parent, type: parentType, isDeleted })
        : originalGet(url)
    );
    renderPage(`/ui/entity/add/document?type=${type}&parentId=10`);
    await screen.findByText(
      'This parent document is unavailable. Select another one.'
    );
    expect(state().parent).toBeNull();
    expect(parentInput()).toHaveValue('');
    expect(parentInput()).toBeRequired();
    expect(state().editor).toBeNull();
    expect(state().authorizationDocument).toBeNull();
    await userEvent.setup().click(screen.getByTestId('document-submit'));
    expect(apiPostForm).not.toHaveBeenCalled();
    expect(
      apiGet.mock.calls.some(([url]) => url === `${getDocumentDetailsUrl}90`)
    ).toBe(false);
  }
);

it.each([
  ['Article', 'Issue'],
  ['Issue', 'Collection']
])(
  'waits for a sharing decision when the inherited authorization fails for a file-free %s',
  async (type, parentType) => {
    const originalGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url => {
      if (url === `${getDocumentDetailsUrl}10`)
        return Promise.resolve({ ...parent, type: parentType });
      if (url === `${getDocumentDetailsUrl}90`)
        return Promise.reject(new Error('Permission unavailable'));
      return originalGet(url);
    });
    apiPostForm.mockResolvedValueOnce({ document: { id: 42 } });
    renderPage(`/ui/entity/add/document?type=${type}&parentId=10`);
    const user = userEvent.setup();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeVisible();
    expect(state().parent).toMatchObject({ id: 10, title: parent.title });
    expect(parentInput()).toHaveValue(parent.title);
    await fillRequiredFields(user);

    const submit = screen.getByTestId('document-submit');
    expect(submit).toBeDisabled();
    fireEvent.submit(submit.form);
    expect(apiPostForm).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', {
        name: messages['documentForm.continueWithoutInheritedAuthorization']
      })
    );
    expect(
      within(screen.getByTestId('document-authors')).getByRole('combobox')
    ).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(submit).toBeEnabled();
    await user.click(submit);
    await waitFor(() => expect(apiPostForm).toHaveBeenCalledOnce());
    const [, body] = apiPostForm.mock.calls[0];
    expect(body.get('parent[id]')).toBe('10');
    expect(body.has('option')).toBe(false);
    expect(body.has('authorizationDocument[id]')).toBe(false);
    expect(body.has('files')).toBe(false);
  }
);

it('ignores a contextual failure after a replacement was selected', async () => {
  const pending = Promise.withResolvers();
  const originalGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}10` ? pending.promise : originalGet(url)
  );
  renderPage();
  const user = userEvent.setup();
  await user.type(parentInput(), 'Replacement');
  await user.click(
    await screen.findByRole('option', { name: /Replacement issue/ })
  );
  await waitFor(() => expect(state().parent?.title).toBe(replacement.title));
  await act(async () => pending.reject(new Error('Old parent unavailable')));
  expect(state().parent).toMatchObject({ id: 11, title: replacement.title });
  expect(parentInput()).toHaveValue(replacement.title);
});
