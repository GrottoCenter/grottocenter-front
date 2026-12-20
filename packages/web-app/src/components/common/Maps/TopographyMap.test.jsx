import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import './common/setupLeafletRotate';
import 'leaflet-rotate';
import messages from '@/../public/lang/en.json';
import TopographyMap from './TopographyMap';

afterEach(() => {
  vi.useRealTimers();
});

it('zooms only the current sheet and cancels pending wheel input on teardown', () => {
  vi.useFakeTimers();
  const views = new Map();
  const sheet = name => (
    <StrictMode>
      <IntlProvider locale="en" messages={messages}>
        <TopographyMap
          key={name}
          src={`/${name}.png`}
          alt={name}
          width={1600}
          height={900}
          views={views}
          viewKey={name}
        />
      </IntlProvider>
    </StrictMode>
  );
  const zoomIn = () =>
    fireEvent.wheel(screen.getByTestId('topography-map'), { deltaY: -120 });
  const flushZoom = () => act(() => vi.advanceTimersByTime(100));

  const { rerender, unmount } = render(sheet('first'));
  zoomIn();
  flushZoom();
  zoomIn();
  rerender(sheet('second'));
  flushZoom();
  expect(views.get('first').atOverview).toBe(false);
  zoomIn();
  unmount();
  flushZoom();
  expect(views.get('second').atOverview).toBe(true);
});
