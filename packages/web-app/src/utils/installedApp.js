import { matchPath } from 'react-router-dom';

import getRouterBasename, {
  getRouterRelativePathname
} from './getRouterBasename';

export const isStandaloneApp = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true);

export const isInstalledApp = () =>
  isStandaloneApp() ||
  (typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://org.grottocenter.twa'));

export const hasPreviousAppPage = ({ history, location, navigation }) => {
  if (!navigation) {
    // React Router starts its index at zero on a fresh page and increments
    // it on push. The history length also counts entries ahead of this one.
    return history.state?.idx > 0;
  }

  if (!navigation.canGoBack) return false;
  const previousUrl =
    navigation.entries()[navigation.currentEntry.index - 1]?.url;
  if (!previousUrl) return false;

  const previous = new URL(previousUrl);
  const relativePath = getRouterRelativePathname(previous.pathname);
  return (
    previous.origin === location.origin &&
    getRouterBasename(previous.pathname) ===
      getRouterBasename(location.pathname) &&
    (relativePath === '/' || matchPath('/ui/*', relativePath) !== null)
  );
};
