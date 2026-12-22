import { Chip } from '@mui/material';
import PermMediaOutlined from '@mui/icons-material/PermMediaOutlined';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';

const PointDocumentBadge = ({ count }) => {
  const { formatMessage } = useIntl();
  if (!count) return null;

  return (
    <Chip
      size="small"
      icon={<PermMediaOutlined />}
      aria-label={`${formatMessage({ id: 'Documents' })} (${count})`}
      label={count}
      sx={{
        ml: 1,
        bgcolor: 'action.hover',
        color: 'primary.main',
        fontWeight: 'bold',
        '& .MuiChip-icon': { color: 'inherit' }
      }}
    />
  );
};

PointDocumentBadge.propTypes = {
  count: PropTypes.number
};

export default PointDocumentBadge;
