import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import messages from '@/../public/lang/en.json';
import copyToClipboard from '@/utils/clipboard';
import ScrollableContent from './Layouts/Fixed/ScrollableContent';

vi.mock('@/utils/clipboard', () => ({ default: vi.fn() }));
const onSuccess = vi.fn();
const onError = vi.fn();
vi.mock('@/hooks/useNotification', () => ({
  useNotification: () => ({ onSuccess, onError })
}));

const touch = { touches: [{ clientX: 10, clientY: 10 }] };
const renderHeading = () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <ScrollableContent anchorId="history" title="History">
        Content
      </ScrollableContent>
    </IntlProvider>,
    { reactStrictMode: true }
  );
  return screen.getByText('History');
};

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState({ idx: 1 }, '', '/entrances/42?test=1#old');
});

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

it('copies on release without triggering the collapsible header click', async () => {
  vi.useFakeTimers();
  const heading = renderHeading();
  fireEvent.touchStart(heading, touch);
  vi.advanceTimersByTime(500);
  expect(copyToClipboard).not.toHaveBeenCalled();
  expect(fireEvent.touchEnd(heading)).toBe(false);
  await Promise.resolve();
  expect(copyToClipboard).toHaveBeenCalledExactlyOnceWith(
    `${window.location.origin}/entrances/42?test=1#history`
  );
  expect(window.location.hash).toBe('#history');
  expect(window.history.state).toEqual({ idx: 1 });
  expect(onSuccess).toHaveBeenCalledWith('Link copied!');
});

it('ignores short taps, scrolling after the delay and cancelled touches', () => {
  vi.useFakeTimers();
  const heading = renderHeading();
  fireEvent.touchStart(heading, touch);
  expect(fireEvent.touchEnd(heading)).toBe(true);
  fireEvent.touchStart(heading, touch);
  vi.advanceTimersByTime(600);
  fireEvent.touchMove(heading, { touches: [{ clientX: 10, clientY: 50 }] });
  fireEvent.touchEnd(heading);
  fireEvent.touchStart(heading, touch);
  fireEvent.touchCancel(heading);
  vi.advanceTimersByTime(600);
  fireEvent.touchEnd(heading);
  expect(copyToClipboard).not.toHaveBeenCalled();
  fireEvent.click(heading);
  expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
});

it('keeps the previous URL and the section open if copying fails', async () => {
  copyToClipboard.mockRejectedValueOnce(new Error('Denied'));
  renderHeading();
  fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));
  await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
  expect(window.location.hash).toBe('#old');
  expect(onSuccess).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute(
    'aria-expanded',
    'true'
  );
});
