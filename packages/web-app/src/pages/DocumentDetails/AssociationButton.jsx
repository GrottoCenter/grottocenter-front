import { useId, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Button,
  ButtonGroup,
  ListItemIcon,
  Menu,
  MenuItem,
  Tooltip
} from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import LinkIcon from '@mui/icons-material/Link';
import EntityCreationIcon from '@/components/common/EntityCreationIcon';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import SectionCreateButton from '@/components/common/SectionCreateButton';
import { TOUCH_SECTION_ACTION_BUTTON_SX } from '@/components/common/sectionActionButtonStyles';
import { useIsDesktopLayout, useOnlineStatus } from '@/hooks';

const AssociationButton = ({
  canAssociateNetwork,
  canAssociatePoint,
  isOpen,
  disabled,
  onSelect
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const isDesktop = useIsDesktopLayout();
  const [anchor, setAnchor] = useState(null);
  const menuId = useId();
  const entranceLabel = formatMessage({ id: 'Associate to an entrance' });
  const options = [
    {
      type: 'entrance',
      label: entranceLabel
    },
    {
      type: 'network',
      label: formatMessage({ id: 'Associate to a network' }),
      isUnavailable: !canAssociateNetwork
    },
    {
      type: 'massif',
      label: formatMessage({ id: 'Associate to a massif' })
    },
    {
      type: 'point',
      label: formatMessage({ id: 'Associate to a point' }),
      isUnavailable: !canAssociatePoint
    }
  ];
  const menuLabel = formatMessage({ id: 'Association options' });
  const primary = (
    <SectionCreateButton
      isOpen={isOpen}
      onToggle={() => onSelect(isOpen ? null : 'entrance')}
      label={isDesktop ? formatMessage({ id: 'Associate' }) : entranceLabel}
      aria-label={entranceLabel}
      tooltip={entranceLabel}
      openTooltip={formatMessage({ id: 'Cancel this search' })}
      disabled={disabled}
      testId="associate-entrances-button"
      icon={
        <EntityCreationIcon
          iconType="entrance"
          size={24}
          BadgeIcon={LinkIcon}
        />
      }
    />
  );

  return (
    <>
      <ButtonGroup
        variant="outlined"
        size="small"
        color={isOpen ? 'error' : 'secondary'}>
        {primary}
        <OfflineDisabled>
          <Tooltip title={isOnline && !disabled ? menuLabel : ''}>
            <Button
              aria-label={menuLabel}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchor)}
              aria-controls={anchor ? menuId : undefined}
              data-testid="association-options"
              disabled={disabled || !isOnline}
              sx={{
                ...TOUCH_SECTION_ACTION_BUTTON_SX,
                width: { xs: 44, md: 36 }
              }}
              onClick={event => setAnchor(event.currentTarget)}>
              <ArrowDropDownIcon />
            </Button>
          </Tooltip>
        </OfflineDisabled>
      </ButtonGroup>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ list: { 'aria-label': menuLabel } }}>
        {options.map(({ type, label, isUnavailable }) => (
          <MenuItem
            key={type}
            data-testid={`associate-${type}-option`}
            disabled={!isOnline || disabled || isUnavailable}
            onClick={() => {
              setAnchor(null);
              onSelect(type);
            }}>
            <ListItemIcon aria-hidden="true">
              <EntityCreationIcon
                iconType={type}
                size={24}
                BadgeIcon={LinkIcon}
              />
            </ListItemIcon>
            {label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

AssociationButton.propTypes = {
  canAssociateNetwork: PropTypes.bool.isRequired,
  canAssociatePoint: PropTypes.bool.isRequired,
  isOpen: PropTypes.bool.isRequired,
  disabled: PropTypes.bool,
  onSelect: PropTypes.func.isRequired
};

export default AssociationButton;
