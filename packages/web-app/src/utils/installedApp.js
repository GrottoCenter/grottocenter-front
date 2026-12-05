export const isStandaloneApp = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true);

export const isInstalledApp = () =>
  isStandaloneApp() ||
  (typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://org.grottocenter.twa'));
