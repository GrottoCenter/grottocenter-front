import { useEffect, useState } from 'react';

// Whether this origin may read the position, WITHOUT asking for it: the
// Permissions API is a pure read of the permission state and never shows a
// prompt. That is what lets the map display the user's dot on arrival when the
// permission is already granted. A temporary grant may still read as prompt.
// Explicit navigation can recover in that case once it has received a fix.
//
// Browsers without the Permissions API report 'unknown'. The map waits for
// a tap to start, then allows best-effort recovery during that session.
const useGeolocationPermission = () => {
  const [state, setState] = useState('unknown');

  useEffect(() => {
    if (!navigator.permissions?.query) return undefined;

    let status = null;
    let cancelled = false;
    const onChange = () => setState(status.state);

    navigator.permissions
      .query({ name: 'geolocation' })
      .then(result => {
        // Unmounted (or the query lost its race) while the promise was pending.
        if (cancelled) return;
        status = result;
        setState(result.state);
        // The user can grant or revoke from the browser's own settings at any
        // time, with nothing on our side to notice it otherwise.
        result.addEventListener('change', onChange);
      })
      // Rejected: the browser doesn't know this permission name. Stay 'unknown'.
      .catch(() => {});

    return () => {
      cancelled = true;
      if (status) status.removeEventListener('change', onChange);
    };
  }, []);

  return state;
};

export default useGeolocationPermission;
