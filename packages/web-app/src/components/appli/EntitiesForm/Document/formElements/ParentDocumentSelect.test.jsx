import { useContext } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import NewspaperIcon from '@mui/icons-material/Newspaper';
import BookmarksIcon from '@mui/icons-material/Bookmarks';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiGet, apiPost, apiPostForm } from '@/api/client';
import { useCreateDocument } from '@/hooks/mutations/useDocumentForm';
import { getDocumentDetailsUrl } from '@/conf/apiRoutes';
import { renderWithProviders } from '@/test/renderWithProviders';
import messages from '@/../public/lang/en.json';
import DocumentFormProvider, { DocumentFormContext } from '../Provider';
import { DOCUMENT_AUTHORIZE_TO_PUBLISH } from './AddFileForm/FileHelpers';
import ParentDocumentSelect from './ParentDocumentSelect';
import PublicationDatePicker from './PublicationDatePicker';

vi.mock('@/api/client', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPostForm: vi.fn()
}));

const license = { id: 2, name: 'CC-BY' };
const permission = {
  id: 90,
  type: 'Authorization To Publish',
  title: 'Permission'
};
const firstParent = {
  id: 10,
  type: 'Issue',
  title: 'First journal',
  description: 'A journal description',
  _type: 'documents'
};
const secondParent = {
  id: 11,
  type: 'Issue',
  title: 'Second journal',
  _type: 'documents'
};
const details = {
  ...firstParent,
  datePublication: '2020-06',
  mainLanguage: 'fra',
  license: 'CC-BY',
  editor: { id: 20, name: 'Inherited publisher' },
  library: { id: 21, name: 'Inherited library' },
  authorizationDocument: permission,
  option: DOCUMENT_AUTHORIZE_TO_PUBLISH
};

const Form = () => {
  const { document } = useContext(DocumentFormContext);
  return (
    <>
      <ParentDocumentSelect
        labelText="Parent document"
        searchLabelText="Search for a document"
        helperContent="Select the containing document."
        required
      />
      <output data-testid="document-state">{JSON.stringify(document)}</output>
    </>
  );
};

const CreationForm = () => {
  const { document } = useContext(DocumentFormContext);
  const mutation = useCreateDocument();
  return (
    <>
      <Form />
      <button
        type="button"
        onClick={() =>
          mutation.mutate({
            ...document,
            title: document.title || 'New article',
            description: 'New contribution',
            authors: [{ id: 1 }]
          })
        }>
        Save
      </button>
    </>
  );
};

const renderForm = (overrides = {}) =>
  renderWithProviders(
    <DocumentFormProvider
      initialValues={{
        id: 7,
        type: 'Article',
        title: 'Current article',
        mainLanguage: 'eng',
        editor: { id: 1, name: 'Original publisher' },
        parent: null,
        ...overrides
      }}>
      <Form />
    </DocumentFormProvider>,
    { messages }
  );

const getDocument = () =>
  JSON.parse(screen.getByTestId('document-state').textContent);
const input = () => screen.getByRole('combobox', { name: /Parent document/ });
const expectTypeIcon = (container, Icon) => {
  const reference = new DOMParser().parseFromString(
    renderToStaticMarkup(<Icon />),
    'image/svg+xml'
  );
  expect(
    within(container).getByTestId('document-type-icon').querySelector('path')
  ).toHaveAttribute('d', reference.querySelector('path').getAttribute('d'));
};
const search = async query => {
  const user = userEvent.setup();
  await user.clear(input());
  await user.type(input(), query);
  return user;
};

beforeEach(() => {
  vi.clearAllMocks();
  apiPost.mockResolvedValue({ results: [firstParent, secondParent] });
  apiGet.mockImplementation(async url => {
    if (url.includes('/languages'))
      return {
        languages: [
          { id: 'eng', refName: 'English' },
          { id: 'fra', refName: 'French' }
        ]
      };
    if (url.includes('/licenses')) return { licenses: [license] };
    if (url === `${getDocumentDetailsUrl}90`)
      return { ...permission, license: license.name, isValidated: true };
    if (url === `${getDocumentDetailsUrl}11`)
      return { ...secondParent, mainLanguage: 'eng', datePublication: '2021' };
    return details;
  });
});

it('displays an existing parent without inheriting its metadata again', async () => {
  renderForm({ parent: firstParent });
  await waitFor(() => expect(input()).toHaveValue(firstParent.title));
  expect(input()).not.toHaveValue(expect.stringContaining('[Issue]'));
  expectTypeIcon(document.body, NewspaperIcon);
  expect(getDocument().editor.name).toBe('Original publisher');
  expect(
    apiGet.mock.calls.some(([url]) => url.startsWith(getDocumentDetailsUrl))
  ).toBe(false);
});

it('updates the default article date when the issue changes and preserves an explicitly cleared date', async () => {
  renderWithProviders(
    <DocumentFormProvider
      creationContext={{ type: 'Article', parent: { id: 10 } }}>
      <Form />
      <PublicationDatePicker />
    </DocumentFormProvider>,
    { messages }
  );
  const date = screen.getByRole('textbox', { name: 'Publication date' });
  await waitFor(() => expect(date).toHaveValue('2020-06'));

  const user = await search('Second');
  await user.click(
    await screen.findByRole('option', { name: /Second journal/ })
  );
  await waitFor(() => expect(date).toHaveValue('2021'));
  await user.clear(date);

  await search('First');
  await user.click(
    await screen.findByRole('option', { name: /First journal/ })
  );
  await waitFor(() => expect(getDocument().isParentPending).toBe(false));
  expect(getDocument().parent.id).toBe(10);
  expect(date).toHaveValue('');
});

it('keeps an existing article date empty when an issue is selected in edit mode', async () => {
  renderForm();
  const user = await search('First');
  await user.click(
    await screen.findByRole('option', { name: /First journal/ })
  );
  await waitFor(() => expect(getDocument().isParentPending).toBe(false));
  expect(getDocument().parent.id).toBe(10);
  expect(getDocument().datePublication).toBe('');
});

it.each([undefined, null, ''])(
  'can open the suggestions for a parent with title %s',
  async title => {
    renderForm({ parent: { id: 10, type: 'Issue', title } });
    await userEvent.setup().click(input());
    const option = await screen.findByRole('option', { name: /10/ });
    expectTypeIcon(option, NewspaperIcon);
    expect(input()).toHaveValue('10');
    expect(getDocument().parent.id).toBe(10);
  }
);

it.each([
  ['Article', 'Issue', NewspaperIcon],
  ['Issue', 'Collection', BookmarksIcon]
])(
  'shows the parent type icon before selection, searches allowed parents for %s and excludes itself',
  async (type, parentType, icon) => {
    const defaultGet = apiGet.getMockImplementation();
    apiGet.mockImplementation(url =>
      url === `${getDocumentDetailsUrl}10`
        ? Promise.resolve({ ...details, type: parentType })
        : defaultGet(url)
    );
    apiPost.mockResolvedValue({
      results: [
        { ...firstParent, type: parentType },
        { ...firstParent, id: '7', title: 'Current document' }
      ]
    });
    renderForm({ type });
    expectTypeIcon(screen.getByTestId('document-parent'), icon);
    const user = await search('Fi');
    const option = await screen.findByRole('option', { name: /First journal/ });
    expect(option).not.toHaveTextContent(`[${parentType}]`);
    expectTypeIcon(option, icon);
    expect(
      within(option).getByRole('img', { name: messages[parentType] })
    ).toBeInTheDocument();
    expect(option).toHaveAccessibleName(new RegExp(messages[parentType]));
    expect(
      screen.queryByRole('option', { name: /Current document/ })
    ).not.toBeInTheDocument();
    expect(apiPost).toHaveBeenCalledWith(expect.any(String), {
      query: 'Fi',
      entities: ['documents'],
      filter: { type: parentType }
    });
    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(getDocument().isParentPending).toBe(false));
    expect(getDocument().parent.id).toBe(10);
    expect(getDocument().mainLanguage).toBe('eng');
    expect(getDocument().editor.name).toBe('Original publisher');
    expect(getDocument().authorizationDocument).toBeNull();
    expect(getDocument().selectOptionAuthorizationDocument).toBeNull();
  }
);

it('transmits collection rights through a newly saved issue to a new article without files', async () => {
  const collection = {
    ...details,
    id: 12,
    type: 'Collection',
    license: 'CC-BY-SA'
  };
  let savedIssue;
  const defaultGet = apiGet.getMockImplementation();
  apiGet.mockImplementation(url => {
    if (url === `${getDocumentDetailsUrl}12`)
      return Promise.resolve(collection);
    if (url === `${getDocumentDetailsUrl}42`)
      return Promise.resolve(savedIssue);
    return defaultGet(url);
  });
  apiPostForm.mockImplementation(async (_url, body) => {
    const saved = {
      id: body.get('type') === 'Issue' ? 42 : 43,
      type: body.get('type'),
      title: body.get('title'),
      license: body.get('license[name]'),
      option: body.get('option'),
      authorizationDocument: {
        id: Number(body.get('authorizationDocument[id]'))
      }
    };
    if (saved.type === 'Issue') savedIssue = saved;
    return { document: saved };
  });
  const renderCreation = (type, parent) =>
    renderWithProviders(
      <DocumentFormProvider creationContext={{ type, parent }}>
        <CreationForm />
      </DocumentFormProvider>,
      { messages }
    );

  const issueForm = renderCreation('Issue', { id: 12 });
  const issueSubmit = screen.getByRole('button', { name: 'Save' });
  await waitFor(() => expect(issueSubmit).toBeEnabled());
  expect(getDocument().authorizationDocument.id).toBe(permission.id);
  await userEvent.setup().click(issueSubmit);
  await waitFor(() => expect(savedIssue).toBeDefined());
  issueForm.unmount();

  renderCreation('Article', { id: savedIssue.id });
  const articleSubmit = screen.getByRole('button', { name: 'Save' });
  await waitFor(() => expect(articleSubmit).toBeEnabled());
  expect(getDocument().authorizationDocument.id).toBe(permission.id);
  await userEvent.setup().click(articleSubmit);
  await waitFor(() => expect(apiPostForm).toHaveBeenCalledTimes(2));
  for (const [, body] of apiPostForm.mock.calls) {
    expect(body.get('authorizationDocument[id]')).toBe('90');
    expect(body.get('license[id]')).toBe('2');
    expect(body.get('option')).toBe(DOCUMENT_AUTHORIZE_TO_PUBLISH);
    expect(body.has('files')).toBe(false);
  }
  expect(apiPostForm.mock.calls[0][1].get('parent[id]')).toBe('12');
  expect(apiPostForm.mock.calls[1][1].get('parent[id]')).toBe('42');
});

it('ignores a pending detail response after the parent is cleared', async () => {
  const defaultGet = apiGet.getMockImplementation();
  let resolveParent;
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}10`
      ? new Promise(resolve => {
          resolveParent = resolve;
        })
      : defaultGet(url)
  );
  renderForm();
  const user = await search('First');
  await user.click(
    await screen.findByRole('option', { name: /First journal/ })
  );
  await waitFor(() => expect(resolveParent).toBeDefined());
  await user.click(
    within(screen.getByTestId('document-parent')).getByRole('button', {
      name: 'Clear'
    })
  );
  await act(async () => resolveParent(details));
  expect(getDocument().parent).toBeNull();
  expect(input()).toHaveValue('');
  expect(input()).toBeRequired();
  expect(getDocument().editor.name).toBe('Original publisher');
  expect(getDocument().mainLanguage).toBe('eng');
});

it('ignores a previous parent authorization when another parent is chosen', async () => {
  const defaultGet = apiGet.getMockImplementation();
  let resolvePermission;
  apiGet.mockImplementation(url =>
    url === `${getDocumentDetailsUrl}90`
      ? new Promise(resolve => {
          resolvePermission = resolve;
        })
      : defaultGet(url)
  );
  renderWithProviders(
    <DocumentFormProvider
      creationContext={{ type: 'Article', parent: { id: 10 } }}>
      <Form />
    </DocumentFormProvider>,
    { messages }
  );
  await waitFor(() => expect(resolvePermission).toBeDefined());
  const user = await search('Second');
  await user.click(
    await screen.findByRole('option', { name: /Second journal/ })
  );
  await waitFor(() => expect(getDocument().parent.id).toBe(11));
  await act(async () => resolvePermission(permission));
  await waitFor(() => expect(getDocument().editor).toBeNull());
  expect(getDocument().authorizationDocument).toBeNull();
  expect(getDocument().selectOptionAuthorizationDocument).toBeNull();
  expect(getDocument().mainLanguage).toBe('eng');
});
