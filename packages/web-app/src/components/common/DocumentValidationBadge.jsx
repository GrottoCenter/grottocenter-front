import { useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Chip, IconButton, Popover, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import UpdateIcon from '@mui/icons-material/Update';

import { getDocumentValidationBadge } from '@/utils/documentValidationStatus';
import { DocumentValidationStatusPropType } from '@/types/document.type';

const DocumentValidationBadge = ({ validationStatus, compact = false }) => {
  const { formatMessage } = useIntl();
  const [anchorEl, setAnchorEl] = useState(null);
  const badge = getDocumentValidationBadge(validationStatus);
  if (!badge) return null;
  let icon = (
    <HourglassEmptyIcon data-testid="document-validation-pending-icon" />
  );
  if (validationStatus === 'rejected') {
    icon = <CloseIcon data-testid="document-validation-rejected-icon" />;
  } else if (compact && validationStatus === 'modificationPending') {
    icon = <UpdateIcon data-testid="document-validation-revalidation-icon" />;
  }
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
