import PropTypes from 'prop-types';
import authorType from './author.type';
import { NamePropTypes } from './name.type';

export const associationType = PropTypes.shape({
  type: PropTypes.oneOf(['entrance', 'network']).isRequired,
  id: PropTypes.number.isRequired,
  name: PropTypes.string
});

const pointType = PropTypes.shape({
  id: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  association: associationType,
  canAssociate: PropTypes.bool,
  underground: PropTypes.bool,
  latitude: PropTypes.number,
  longitude: PropTypes.number,
  country: PropTypes.string,
  countryName: PropTypes.string,
  region: PropTypes.string,
  county: PropTypes.string,
  city: PropTypes.string,
  names: PropTypes.arrayOf(NamePropTypes),
  documentCount: PropTypes.number,
  positionCount: PropTypes.number,
  positions: PropTypes.arrayOf(
    PropTypes.shape({
      documentId: PropTypes.number.isRequired,
      fileId: PropTypes.number,
      pageNumber: PropTypes.number,
      u: PropTypes.number,
      v: PropTypes.number,
      document: PropTypes.shape({ title: PropTypes.string })
    })
  ),
  description: PropTypes.string,
  isDeleted: PropTypes.bool,
  author: authorType,
  reviewer: authorType,
  dateInscription: PropTypes.string,
  dateReviewed: PropTypes.string
});

export default pointType;
