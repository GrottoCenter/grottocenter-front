import PropTypes from 'prop-types';
import authorType from './author.type';
import idNameType from './idName.type';
import { NamePropTypes } from './name.type';

const pointType = PropTypes.shape({
  id: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  // #1696 / grottocenter-api#1978: delete only caveId and migrate point
  // fixtures to entrance/network (both null for an unassociated point).
  caveId: PropTypes.number,
  entrance: idNameType,
  network: idNameType,
  underground: PropTypes.bool,
  latitude: PropTypes.number,
  longitude: PropTypes.number,
  country: PropTypes.string,
  countryName: PropTypes.string,
  region: PropTypes.string,
  county: PropTypes.string,
  city: PropTypes.string,
  names: PropTypes.arrayOf(NamePropTypes),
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
