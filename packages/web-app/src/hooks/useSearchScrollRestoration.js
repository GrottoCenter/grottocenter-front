import { useEffect } from 'react';

const positions = new Map();

const useSearchScrollRestoration = (scrollerRef, restorationKey) => {
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !restorationKey) return undefined;
    const saved = positions.get(restorationKey);
    let isRestoring = Boolean(saved);
    let frame;
    let resultId = saved?.resultId;
    let snapshot = saved ?? { top: 0, left: 0 };
    const rememberPosition = () => {
      if (isRestoring) return;
      const table = scroller.querySelector('[data-results-scroll]');
      snapshot = {
        top: scroller.scrollTop,
        left: table?.scrollLeft ?? 0
      };
    };
    const rememberFocus = event => {
      const result = event.target.closest('[data-result-id]');
      if (result) resultId = result.dataset.resultId;
      rememberPosition();
    };
    const restorePosition = () => {
      if (!isRestoring) return;
      const results = scroller.querySelector('[data-results-loading]');
      if (!results || results.dataset.resultsLoading === 'true') return;
      const link = Array.from(
        scroller.querySelectorAll('[data-result-link]')
      ).find(
        element =>
          element.closest('[data-result-id]')?.dataset.resultId === resultId
      );
      // Wait for asynchronous rows before restoring the actual page scroller.
      if (
        scroller.scrollHeight - scroller.clientHeight < saved.top &&
        !scroller.querySelector('[data-result-id]')
      )
        return;
      scroller.scrollTo({ top: saved.top, behavior: 'instant' });
      const table = scroller.querySelector('[data-results-scroll]');
      if (table) {
        table.scrollLeft = saved.left;
      }
      if (link) link.focus({ preventScroll: true });
      isRestoring = false;
      rememberPosition();
    };
    const restore = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(restorePosition);
    };
    const resizeObserver = new ResizeObserver(restore);
    resizeObserver.observe(scroller);
    const mutationObserver = new MutationObserver(restore);
    mutationObserver.observe(scroller, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-results-loading']
    });
    scroller.addEventListener('focusin', rememberFocus);
    scroller.addEventListener('scroll', rememberPosition, true);
    scroller.addEventListener('click', rememberFocus, true);
    restore();
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      cancelAnimationFrame(frame);
      scroller.removeEventListener('focusin', rememberFocus);
      scroller.removeEventListener('scroll', rememberPosition, true);
      scroller.removeEventListener('click', rememberFocus, true);
      if (!isRestoring) {
        positions.delete(restorationKey);
        positions.set(restorationKey, {
          ...snapshot,
          resultId
        });
        if (positions.size > 60)
          positions.delete(positions.keys().next().value);
      }
    };
  }, [scrollerRef, restorationKey]);
};

export default useSearchScrollRestoration;
