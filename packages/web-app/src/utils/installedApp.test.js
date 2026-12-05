import { hasPreviousAppPage } from './installedApp';

describe('hasPreviousAppPage', () => {
  it.each([
    [null, false],
    [{ idx: 0 }, false],
    [{ idx: 2 }, true]
  ])(
    'checks the router index without the Navigation API (%j)',
    (state, expected) => {
      expect(hasPreviousAppPage({ history: { state, length: 4 } })).toBe(
        expected
      );
    }
  );

  it('uses the Navigation API instead of the router index when available', () => {
    expect(
      hasPreviousAppPage({
        history: { state: { idx: 2 } },
        navigation: { canGoBack: false }
      })
    ).toBe(false);
  });

  const origin = 'https://staging.grottocenter.org';
  it.each([
    ['/ui/map', '/', true],
    ['/ui/map', '/ui/entrances', true],
    ['/ui/map', '/api/v1/caves', false],
    ['/ui/map', 'https://example.org/ui/map', false],
    ['/pr/1694/ui/map', '/pr/1694', true],
    ['/pr/1694/ui/map', '/pr/1694/ui/entrances', true],
    ['/pr/1694/ui/map', '/pr/1700/ui/map', false],
    ['/pr/1694/ui/map', '/ui/map', false],
    ['/pr/1694/ui/map', null, false]
  ])(
    'checks the entry before %s (%s)',
    (currentPath, previousPath, expected) => {
      const location = new URL(currentPath, origin);
      const previousUrl = previousPath && new URL(previousPath, origin).href;
      const navigation = {
        canGoBack: true,
        currentEntry: { index: 1 },
        entries: () => [
          { url: previousUrl },
          { url: location.href },
          { url: `${origin}/ui/documents` }
        ]
      };

      expect(hasPreviousAppPage({ location, navigation })).toBe(expected);
    }
  );
});
