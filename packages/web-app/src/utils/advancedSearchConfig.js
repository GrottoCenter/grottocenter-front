import { DEFAULT_PERSON_TYPE } from './personTypes';
import { DEFAULT_ORGANIZATION_TYPE } from './organizationTypes';

export const SEARCH_PAGE_SIZE_OPTIONS = [20, 100, 200];
export const MAX_SEARCH_CARD_ROWS = 600;

export const DOCUMENT_SEARCH_FILTERS = {
  title: '',
  description: '',
  type: '',
  hasFiles: '',
  'subjects.code': '',
  identifierType: '',
  identifier: '',
  importSource: '',
  importId: '',
  datePublication: '',
  'iso3166.iso': '',
  license: '',
  pages: '',
  'authors.nickname': '',
  'authorsOrganization.name': '',
  'editor.name': '',
  'library.name': '',
  issue: '',
  'parent.title': '',
  'cave.name': '',
  'entrances.name': '',
  'massifs.name': ''
};

export const ENTRANCE_SEARCH_FILTERS = {
  country: '',
  iso3166: '',
  region: '',
  county: '',
  'massifs.id': null,
  'massifs.name': '',
  city: '',
  'commentsRating.aestheticism': null,
  'commentsRating.approach': null,
  'commentsRating.caving': null,
  'cave.name': '',
  'cave.depth': null,
  'cave.length': null,
  'cave.isDiving': null,
  isTouristic: null,
  dangerPollution: null,
  dataQuality: null
};

export const ORGANIZATION_SEARCH_FILTERS = {
  type: DEFAULT_ORGANIZATION_TYPE,
  city: '',
  county: '',
  country: '',
  postalCode: '',
  region: ''
};

export const PERSON_SEARCH_FILTERS = { type: DEFAULT_PERSON_TYPE };

export const SEARCH_FILTER_DEFAULTS = {
  documents: DOCUMENT_SEARCH_FILTERS,
  entrances: ENTRANCE_SEARCH_FILTERS,
  organizations: ORGANIZATION_SEARCH_FILTERS,
  persons: PERSON_SEARCH_FILTERS,
  massifs: {}
};
