import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';

import { getDocumentAuthorName } from '@/utils/documentAuthor';
import {
  getPersonIconType,
  getPersonTypeLabelId,
  isPersonType
} from '@/utils/personTypes';
import CustomIcon from './CustomIcon';
import IconLabel from './IconLabel';
import OrganizationIcon from './OrganizationIcon';

const DocumentAuthorLabel = ({
  author,
  entityType = 'persons',
  size = 18,
  alignToFirstLine = false
}) => {
  const { formatMessage } = useIntl();
  const isOrganization = entityType === 'organizations';
  const name = isOrganization
    ? author.name
    : getDocumentAuthorName(author, formatMessage);
  return (
    <IconLabel
      alignToFirstLine={alignToFirstLine}
      icon={
        isOrganization ? (
          <OrganizationIcon organizationType={author.type} size={size} />
        ) : (
          <CustomIcon
            type={getPersonIconType(author.type)}
            size={size}
            alt={
              isPersonType(author.type)
                ? formatMessage({ id: getPersonTypeLabelId(author.type) })
                : ''
            }
          />
        )
      }>
      {name}
    </IconLabel>
  );
};

DocumentAuthorLabel.propTypes = {
  author: PropTypes.shape({
    id: PropTypes.number,
    name: PropTypes.string,
    surname: PropTypes.string,
    nickname: PropTypes.string,
    type: PropTypes.string
  }).isRequired,
  entityType: PropTypes.oneOf(['persons', 'organizations']),
  size: PropTypes.number,
  alignToFirstLine: PropTypes.bool
};

export default DocumentAuthorLabel;
