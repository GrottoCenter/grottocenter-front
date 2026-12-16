import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Chip, Tooltip } from '@mui/material';

import RoleIcon from './RoleIcon';

const RoleChip = ({ roleName, compact = false, sx = {} }) => {
  const { formatMessage } = useIntl();
  const label = formatMessage({ id: roleName, defaultMessage: roleName });

  const chip = (
    <Chip
      component="span"
      data-testid={`role-chip-${roleName}`}
      role={compact ? 'img' : undefined}
      aria-label={compact ? label : undefined}
      tabIndex={compact ? 0 : undefined}
      icon={<RoleIcon roleName={roleName} />}
      label={compact ? null : label}
      variant="outlined"
      size="small"
      sx={[
        { '& .MuiChip-icon': { color: 'inherit' } },
        compact && {
          width: 28,
          height: 28,
          '& .MuiChip-icon': { m: 0 },
          '& .MuiChip-label': { display: 'none' },
          '&:focus-visible': { outline: '2px solid', outlineOffset: 2 }
        },
        ...(Array.isArray(sx) ? sx : [sx])
      ]}
    />
  );
  return compact ? <Tooltip title={label}>{chip}</Tooltip> : chip;
};

RoleChip.propTypes = {
  roleName: PropTypes.string.isRequired,
  compact: PropTypes.bool,
  sx: PropTypes.oneOfType([PropTypes.object, PropTypes.array, PropTypes.func])
};

export default RoleChip;
