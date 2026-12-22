import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Button, Tooltip } from '@mui/material';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { useOnlineStatus, useIsDesktopLayout } from '../../hooks';
import OfflineDisabled from './OfflineDisabled';
import AppLink from './AppLink';
import {
  MOBILE_SECTION_ACTION_BUTTON_SX,
  TOUCH_SECTION_ACTION_BUTTON_SX
} from './sectionActionButtonStyles';

/**
 * The trigger a section header uses to open its own create / associate panel,
 * and to close it again — one button with two states.
 *
 * Extracted because the same fifteen lines of JSX sat in ten section headers
 * (descriptions, comments, histories, locations, riggings, documents ×2,
 * organization caves, account organizations, account entrances), which meant
 * ten places to get the offline rule right. That rule is narrow enough to be
 * worth stating once:
 *
 *   OPENING needs the network — every one of these panels ends in an API
 *   write. CLOSING never does, and must stay available, or an offline user who
 *   opened a panel while online is trapped in it.
 *
 * Hence a single `isBlocked` driving all three of the wrapper, the tooltip and
 * the button: they cannot drift apart. The tooltip is blanked rather than left
 * in place because a disabled <button> emits no hover — MUI warns about it, and
 * OfflineDisabled's own tooltip is the one that shows.
 *
 * By default, the outlined button only shows its icon below `md`. A `to`
 * destination uses the same appearance for navigation to a creation page.
 */
const SectionCreateButton = ({
  isOpen = false,
  onToggle,
  to,
  target,
  label,
  'aria-label': ariaLabel,
  tooltip,
  openTooltip,
  icon = <AddCircleIcon />,
  color = 'secondary',
  iconOnly = false,
  showLabelOnMobile = false,
  variant = 'outlined',
  size = 'small',
  disabled = false,
  testId = undefined,
  sx = []
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const isDesktop = useIsDesktopLayout();
  const showLabel = !iconOnly && (isDesktop || showLabelOnMobile);
  const isBlocked = !isOnline && !isOpen;

  const cancelLabel = formatMessage({ id: 'Cancel' });
  const currentLabel = isOpen ? cancelLabel : label;
  const customLabel = isOpen ? undefined : ariaLabel;
  const currentIcon = isOpen ? <CancelIcon /> : icon;
  const currentColor = isOpen ? 'error' : color;
  // A section that has nothing verbose to say falls back to the visible label —
  // saves callers from repeating themselves, and matters more since the label
  // is now hidden on mobile and the tooltip is the only affordance left.
  const currentTooltip = (isOpen && openTooltip) || tooltip || currentLabel;

  return (
    <OfflineDisabled disabled={isBlocked}>
      <Tooltip
        title={isBlocked || disabled ? '' : currentTooltip}
        describeChild={!!to || showLabelOnMobile}>
        <Button
          component={to ? AppLink : undefined}
          to={to}
          target={target}
          color={currentColor}
          size={size}
          variant={variant}
          disableElevation={variant === 'contained'}
          disabled={isBlocked || disabled}
          onClick={event => {
            // Navigation must not expand the enclosing collapsible section.
            if (to) event.stopPropagation();
            onToggle?.(event);
          }}
          data-testid={testId}
          startIcon={showLabel ? currentIcon : undefined}
          aria-label={showLabel ? customLabel : currentLabel}
          sx={[
            !showLabel && size === 'small' && MOBILE_SECTION_ACTION_BUTTON_SX,
            TOUCH_SECTION_ACTION_BUTTON_SX,
            ...(Array.isArray(sx) ? sx : [sx])
          ]}>
          {showLabel ? currentLabel : currentIcon}
        </Button>
      </Tooltip>
    </OfflineDisabled>
  );
};

SectionCreateButton.propTypes = {
  isOpen: PropTypes.bool,
  onToggle: PropTypes.func,
  to: PropTypes.string,
  target: PropTypes.oneOf(['_blank', '_self']),
  // Already translated: the id differs per section (New / Add / Associate /
  // Join), while the closed state's label is always 'Cancel' and is handled
  // here.
  label: PropTypes.node.isRequired,
  'aria-label': PropTypes.string,
  // Falls back to `label` when the section has nothing more verbose to say.
  tooltip: PropTypes.string,
  // Falls back to `tooltip` when a section has nothing better to say once open.
  openTooltip: PropTypes.string,
  icon: PropTypes.node,
  color: PropTypes.oneOf(['primary', 'secondary', 'success']),
  iconOnly: PropTypes.bool,
  showLabelOnMobile: PropTypes.bool,
  variant: PropTypes.oneOf(['outlined', 'contained']),
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  disabled: PropTypes.bool,
  testId: PropTypes.string,
  sx: PropTypes.oneOfType([PropTypes.object, PropTypes.array, PropTypes.func])
};

export default SectionCreateButton;
