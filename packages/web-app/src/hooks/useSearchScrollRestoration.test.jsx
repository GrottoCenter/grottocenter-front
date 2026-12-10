import { useRef } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import useSearchScrollRestoration from './useSearchScrollRestoration';

const Results = ({ entryKey, loading = false, empty = false }) => {
  const ref = useRef();
  useSearchScrollRestoration(ref, entryKey);
  return (
    <div ref={ref} data-testid="scroller">
      <div data-results-loading={loading}>
        <div data-results-scroll data-testid="horizontal">
          {!empty && (
            <div data-result-id="42">
              <a
                href="/ui/documents/42"
                data-result-link
                onClick={event => event.preventDefault()}>
                Cave
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

it('finishes restoration on an empty loaded page and records later scrolling', async () => {
  const scrollTo = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value: scrollTo
  });
  const entryKey = 'empty-results';
  const first = render(<Results entryKey={entryKey} />);
  screen.getByTestId('scroller').scrollTop = 480;
  fireEvent.scroll(screen.getByTestId('scroller'));
  first.unmount();
  const second = render(<Results entryKey={entryKey} empty />);
  await waitFor(() =>
    expect(scrollTo).toHaveBeenCalledWith({ top: 480, behavior: 'instant' })
  );
  screen.getByTestId('scroller').scrollTop = 120;
  fireEvent.scroll(screen.getByTestId('scroller'));
  second.unmount();
  scrollTo.mockClear();
  render(<Results entryKey={entryKey} />);
  await waitFor(() =>
    expect(scrollTo).toHaveBeenCalledWith({ top: 120, behavior: 'instant' })
  );
});

it.each(['focusIn', 'click'])(
  'restores both axes and the result after %s, waiting for loaded rows',
  async interaction => {
    const scrollTo = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      value: scrollTo
    });
    const entryKey = `return-from-detail-${interaction}`;
    const first = render(<Results entryKey={entryKey} />);
    screen.getByTestId('scroller').scrollTop = 480;
    screen.getByTestId('horizontal').scrollLeft = 160;
    fireEvent[interaction](screen.getByRole('link'));
    // Route teardown can remove rows and clamp scroll offsets before cleanup.
    screen.getByTestId('scroller').scrollTop = 0;
    screen.getByTestId('horizontal').scrollLeft = 0;
    first.unmount();
    const second = render(<Results entryKey={entryKey} loading />);
    expect(scrollTo).not.toHaveBeenCalled();
    second.rerender(<Results entryKey={entryKey} />);
    await waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({ top: 480, behavior: 'instant' })
    );
    expect(screen.getByTestId('horizontal').scrollLeft).toBe(160);
    expect(screen.getByRole('link')).toHaveFocus();
  }
);
