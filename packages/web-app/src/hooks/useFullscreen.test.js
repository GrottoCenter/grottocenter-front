import { act, renderHook } from '@testing-library/react';
import useFullscreen from './useFullscreen';

it('exits a delayed fullscreen request if the gallery has already closed', async () => {
  const target = document.createElement('div');
  let accept;
  target.requestFullscreen = () =>
    new Promise(resolve => {
      accept = resolve;
    });
  const exitFullscreen = vi.fn().mockResolvedValue();
  const { result, rerender } = renderHook(open => useFullscreen(open), {
    initialProps: true
  });
  act(() => result.current.fullscreenRef(target));
  const request = result.current.toggleFullscreen();
  rerender(false);
  Object.defineProperties(document, {
    fullscreenElement: { configurable: true, value: target },
    exitFullscreen: { configurable: true, value: exitFullscreen }
  });
  try {
    accept();
    await request;
    expect(exitFullscreen).toHaveBeenCalledOnce();
  } finally {
    delete document.fullscreenElement;
    delete document.exitFullscreen;
  }
});
