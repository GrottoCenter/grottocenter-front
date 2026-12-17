import PropTypes from 'prop-types';
import { Typography } from '@mui/material';
import { useIntl } from 'react-intl';

import {
  getDocumentAuthorLabels,
  getDocumentAuthorName
} from '@/utils/documentAuthor';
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
  alignToFirstLine = false,
  showPersonType = true
}) => {
  const { formatMessage } = useIntl();
  const isOrganization = entityType === 'organizations';
  const name = isOrganization
    ? author.name
    : getDocumentAuthorName(author, getDocumentAuthorLabels(formatMessage));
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
              !showPersonType && isPersonType(author.type)
                ? formatMessage({ id: getPersonTypeLabelId(author.type) })
                : ''
            }
          />
        )
      }>
      {name}
      {showPersonType && !isOrganization && isPersonType(author.type) && (
        <Typography
          component="span"
          variant="body2"
          sx={{ ml: 0.5, opacity: 0.8 }}>
          ({formatMessage({ id: getPersonTypeLabelId(author.type) })})
        </Typography>
      )}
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
  alignToFirstLine: PropTypes.bool,
  showPersonType: PropTypes.bool
};

export default DocumentAuthorLabel;
