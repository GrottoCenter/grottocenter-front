import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import AppLink from '@/components/common/AppLink';
import store from '@/store';
import useRenderPopup from './useRenderPopup';

it.each(['', '/pr/1683'])('preserves the popup link basename %j', basename => {
  const originalUrl = window.location.href;
  window.history.replaceState(null, '', `${basename}/ui/map`);

  try {
    const { result } = renderHook(() => useRenderPopup(), {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>
    });
    const markup = result.current(
      <AppLink to="/ui/entrances/42">Test entrance</AppLink>
    );
    const popup = new DOMParser().parseFromString(markup, 'text/html');

    expect(popup.querySelector('a')?.getAttribute('href')).toBe(
      `${basename}/ui/entrances/42`
    );
  } finally {
    window.history.replaceState(null, '', originalUrl);
  }
});
