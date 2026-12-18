import { useSyncExternalStore } from 'react';

// Each list row may contain several offline-aware controls. Share the
// browser listeners while retaining the last event until the last unmount.
const listeners = new Set();
const readOnline = () => typeof navigator === 'undefined' || navigator.onLine;
let isOnline;
const onChange = event => {
  isOnline = event.type === 'online';
  listeners.forEach(notify => notify());
};
const subscribe = notify => {
  if (!listeners.size) {
    isOnline = readOnline();
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
  }
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
    }
  };
};
const getSnapshot = () => (listeners.size ? isOnline : readOnline());

export const useOnlineStatus = () =>
  useSyncExternalStore(subscribe, getSnapshot, readOnline);
