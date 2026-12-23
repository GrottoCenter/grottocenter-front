import { useCallback, useEffect, useRef, useState } from 'react';

// Keep the fullscreen target stable while the media inside it changes.
const useFullscreen = open => {
  const [target, setTarget] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasError, setHasError] = useState(false);
  const activeTarget = useRef(null);

  // Escape can arrive before React has rendered the fullscreenchange event.
  // Check the browser directly so a second Escape never re-enters fullscreen.
  const exitFullscreen = useCallback(() => {
    if (!target || document.fullscreenElement !== target) return false;
    document.exitFullscreen().catch(() => {});
    return true;
  }, [target]);

  useEffect(() => {
    if (!open || !target) return undefined;
    activeTarget.current = target;
    const handleChange = () =>
      setIsFullscreen(document.fullscreenElement === target);
    handleChange();
    document.addEventListener('fullscreenchange', handleChange);
    return () => {
      activeTarget.current = null;
      document.removeEventListener('fullscreenchange', handleChange);
      exitFullscreen();
    };
  }, [open, target, exitFullscreen]);

  const toggleFullscreen = async () => {
    if (!target || activeTarget.current !== target) return;
    if (exitFullscreen()) return;
    try {
      await target.requestFullscreen();
      // The dialog can close before the browser accepts the request.
      if (activeTarget.current !== target) exitFullscreen();
    } catch (_error) {
      if (activeTarget.current === target) setHasError(true);
    }
  };

  return {
    fullscreenRef: setTarget,
    isFullscreen,
    exitFullscreen,
    canFullscreen:
      !hasError && document.fullscreenEnabled && !!target?.requestFullscreen,
    toggleFullscreen
  };
};

export default useFullscreen;
