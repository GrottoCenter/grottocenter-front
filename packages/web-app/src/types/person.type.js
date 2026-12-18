import PropTypes from 'prop-types';

import { DocumentChildPropTypes } from './document.type';
import { OrganizationSimplePropTypes } from './organization.type';

export const PracticeEntrancePropTypes = PropTypes.shape({
  id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  name: PropTypes.string,
  latitude: PropTypes.number,
  longitude: PropTypes.number
});

export const PersonPropTypes = PropTypes.shape({
  id: PropTypes.number,
  name: PropTypes.string,
  surname: PropTypes.string,
  nickname: PropTypes.string,
  avatarUrl: PropTypes.string,
  customMessage: PropTypes.string,
  type: PropTypes.string,
  language: PropTypes.string,
  groups: PropTypes.arrayOf(PropTypes.shape({})),
  organizations: PropTypes.arrayOf(OrganizationSimplePropTypes),
  documents: PropTypes.arrayOf(DocumentChildPropTypes),
  authoredCount: PropTypes.number,
  goalEntrances: PropTypes.arrayOf(PracticeEntrancePropTypes),
  exploredEntrances: PropTypes.arrayOf(PracticeEntrancePropTypes)
});
