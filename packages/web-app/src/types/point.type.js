import PropTypes from 'prop-types';
import authorType from './author.type';
import { DescriptionPropTypes } from './description.type';
import idNameType from './idName.type';
import { NamePropTypes } from './name.type';

const pointType = PropTypes.shape({
  id: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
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
  descriptions: PropTypes.arrayOf(DescriptionPropTypes),
  descriptionCount: PropTypes.number,
  isDeleted: PropTypes.bool,
  redirectTo: PropTypes.number,
  author: authorType,
  reviewer: authorType,
  dateInscription: PropTypes.string,
  dateReviewed: PropTypes.string
});

export default pointType;
