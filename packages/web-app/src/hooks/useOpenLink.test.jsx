import { act, renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import useOpenLink from './useOpenLink';

const browser = vi.hoisted(() => ({ isMobile: false }));
vi.mock('react-device-detect', () => browser);

it.each([
  { isMobile: false },
  { isMobile: true, options: { openInNewTab: true } }
])(
  'keeps the router basename when opening a new tab (mobile: $isMobile)',
  ({ isMobile, options }) => {
    browser.isMobile = isMobile;
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { result } = renderHook(() => useOpenLink(), {
      wrapper: ({ children }) => (
        <MemoryRouter
          basename="/pr/1643"
          initialEntries={['/pr/1643/ui/entrances']}>
          {children}
        </MemoryRouter>
      )
    });

    act(() => result.current('/ui/entrances/42', options));

    expect(open).toHaveBeenCalledWith('/pr/1643/ui/entrances/42', '_blank');
    open.mockRestore();
  }
);
