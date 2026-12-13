import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Chip, IconButton, Popover, Tooltip, Typography } from '@mui/material';

import { getDocumentValidationBadge } from '@/utils/documentValidationStatus';
import { DocumentValidationStatusPropType } from '@/types/document.type';
import { documentValidationIcons } from './documentValidationIcons';

const DocumentValidationBadge = ({ validationStatus, compact = false }) => {
  const { formatMessage } = useIntl();
  const [anchorEl, setAnchorEl] = useState(null);
  const badge = getDocumentValidationBadge(validationStatus);
  if (!badge) return null;
  const icon = documentValidationIcons[validationStatus];
  const label = formatMessage({ id: badge.label });

  if (compact) {
    return (
      <>
        <Tooltip title={label}>
          <IconButton
            data-testid="document-validation-badge"
            size="small"
            color={badge.color}
            aria-label={label}
            aria-haspopup="dialog"
            aria-expanded={Boolean(anchorEl)}
            onClick={event => {
              event.stopPropagation();
              setAnchorEl(event.currentTarget);
            }}
            sx={{ flexShrink: 0, width: 44, height: 44 }}>
            {icon}
          </IconButton>
        </Tooltip>
        <Popover
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => setAnchorEl(null)}
          onClick={event => event.stopPropagation()}
          slotProps={{ paper: { role: 'dialog', 'aria-label': label } }}>
          <Typography sx={{ p: 1.5, maxWidth: 280 }}>{label}</Typography>
        </Popover>
      </>
    );
  }

  return (
    <Chip
      component="span"
      data-testid="document-validation-badge"
      size="small"
      variant="outlined"
      color={badge.color}
      icon={icon}
      label={label}
      sx={{
        borderColor: 'currentColor',
        '& .MuiChip-icon': { alignSelf: 'center' },
        height: 'auto',
        fontWeight: 'fontWeightRegular',
        maxWidth: '100%',
        py: 0.25,
        '& .MuiChip-label': {
          whiteSpace: 'normal',
          overflow: 'visible',
          overflowWrap: 'anywhere'
        }
      }}
    />
  );
};

DocumentValidationBadge.propTypes = {
  validationStatus: DocumentValidationStatusPropType,
  compact: PropTypes.bool
};

export default DocumentValidationBadge;
