import getRouterBasename, {
  getRouterRelativePathname
} from './getRouterBasename';

const APP_HOSTS = new Set([
  'grottocenter.org',
  'www.grottocenter.org',
  'staging.grottocenter.org'
]);
const ENTITY_PATH =
  /^\/ui\/(entrances|caves|massifs|documents|organizations|persons|guidelines)\/\d+\/?$/;
const TERRITORY_PATH =
  /^\/ui\/countries\/[a-z]{2}(?:\/(regions)\/[a-z\d-]+)?\/?$/i;
const DEFAULT_PAGE = 'https://grottocenter.org/';

const getEntityRoute = pathname => {
  const route = getRouterRelativePathname(pathname);
  const entity = ENTITY_PATH.exec(route);
  if (entity) return entity[1];
  const territory = TERRITORY_PATH.exec(route);
  return territory ? (territory[1] ?? 'countries') : null;
};

export const resolveMarkdownLink = (value, pageUrl = DEFAULT_PAGE) => {
  const source = value?.trim();
  if (!source || source.includes('\\')) return null;

  const page = new URL(pageUrl);
  const basename = getRouterBasename(page.pathname);
  const isRelative = !/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(source);
  let url;
  try {
    const destination = /^\/ui(?:[/?#]|$)/.test(source)
      ? `${basename}${source}`
      : source;
    url = new URL(destination, page);
  } catch {
    return null;
  }
  if (!['https:', 'http:', 'mailto:'].includes(url.protocol)) return null;

  const sameOrigin = url.origin === page.origin;
  const isPageReference = /^[?#]/.test(source);
  const isAppDestination = sameOrigin || APP_HOSTS.has(url.hostname);
  const icon =
    !isPageReference && isAppDestination
      ? getEntityRoute(url.pathname)
      : null;
  const relativePath = getRouterRelativePathname(url.pathname);
  const isAppRoute =
    isRelative &&
    sameOrigin &&
    basename === getRouterBasename(url.pathname) &&
    (relativePath === '/' || /^\/ui(?:\/|$)/.test(relativePath));
  return {
    href: url.href,
    to: isAppRoute ? `${relativePath}${url.search}${url.hash}` : null,
    icon,
    isExternal: !isPageReference && !isAppDestination
  };
};
