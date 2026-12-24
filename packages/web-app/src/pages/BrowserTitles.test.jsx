import { act, render } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { useEntrance } from '@/hooks';
import en from '@/../public/lang/en.json';
import fr from '@/../public/lang/fr.json';
import EntryPage from './Entry';
import EntranceEdit from './EntityEdit/Entrance/EntranceEdit';
import NewsPage from './homepage/NewsPage';

vi.mock('./homepage/LatestBlogNewsSection', () => ({ default: () => null }));

vi.mock('@/hooks', () => ({
  useEntrance: vi.fn(),
  useCave: () => ({}),
  usePermissions: () => ({ isAdmin: true })
}));
vi.mock('@/components/appli/Entry', () => ({ default: () => null }));
vi.mock('@/components/appli/EntitiesForm', () => ({
  EntranceForm: () => null
}));
vi.mock('@/components/common/Layouts/Fixed/FixedContent', () => ({
  default: () => null
}));
vi.mock('@/components/common/card/Deleted', () => ({
  Deleted: () => null,
  DELETED_ENTITIES: { entrance: 'entrance' }
}));

const renderRoute = path => {
  const router = createMemoryRouter(
    [
      { path: '/', element: null },
      { path: '/news', element: <NewsPage /> },
      { path: '/entrances/:entranceId', element: <EntryPage /> },
      { path: '/entrances/:entranceId/edit', element: <EntranceEdit /> }
    ],
    { initialEntries: [path] }
  );
  const app = (locale, messages) => (
    <IntlProvider locale={locale} messages={messages}>
      <RouterProvider router={router} />
    </IntlProvider>
  );
  const { rerender } = render(app('en', en));
  return {
    navigate: to => act(() => router.navigate(to)),
    switchToFrench: () => rerender(app('fr', fr))
  };
};

beforeEach(() => {
  document.title = 'Grottocenter';
  useEntrance.mockReset();
});

it('distinguishes namesakes on direct visits and back/forward navigation', async () => {
  useEntrance.mockImplementation(id => ({
    data: {
      name: 'Grotte des Fées',
      city: id === '1' ? 'Vallorbe' : 'Châtelperron'
    }
  }));
  const { navigate } = renderRoute('/entrances/1');
  const first = 'Grotte des Fées (Vallorbe) – Grottocenter';
  const second = 'Grotte des Fées (Châtelperron) – Grottocenter';
  expect(document.title).toBe(first);
  await navigate('/entrances/2');
  expect(document.title).toBe(second);
  await navigate(-1);
  expect(document.title).toBe(first);
  await navigate(1);
  expect(document.title).toBe(second);
  await navigate('/');
  expect(document.title).toBe('Grottocenter');
});

it.each([
  { city: null },
  { city: '  ' },
  { city: 'Engins', isSensitive: true }
])(
  'omits unavailable or restricted municipalities even for admins (%o)',
  data => {
    useEntrance.mockReturnValue({ data: { ...data, name: 'Gouffre Berger' } });
    renderRoute('/entrances/1');
    expect(document.title).toBe('Gouffre Berger – Grottocenter');
  }
);

it('clears the previous name during loading and on failure', async () => {
  useEntrance.mockReturnValue({ data: { name: 'Gouffre Berger' } });
  const { navigate } = renderRoute('/entrances/1');
  useEntrance.mockReturnValue({ isPending: true });
  await navigate('/entrances/2');
  expect(document.title).toBe('Grottocenter');
  useEntrance.mockReturnValue({ data: { name: 'Grotte des Fées' } });
  await navigate('/entrances/2?tab=documents');
  expect(document.title).toBe('Grotte des Fées – Grottocenter');
  useEntrance.mockReturnValue({ error: new Error('Unavailable') });
  await navigate('/entrances/3');
  expect(document.title).toBe('Grottocenter');
});

it('localizes static pages and the edit action without changing the entrance name', async () => {
  useEntrance.mockReturnValue({
    data: { name: 'Gouffre Berger', city: 'Engins' }
  });
  const { navigate, switchToFrench } = renderRoute('/news');
  expect(document.title).toBe('News – Grottocenter');
  switchToFrench();
  expect(document.title).toBe('Actualités – Grottocenter');
  await navigate('/entrances/1/edit');
  expect(document.title).toBe('Modifier Gouffre Berger – Grottocenter');
  await navigate(-1);
  expect(document.title).toBe('Actualités – Grottocenter');
});
