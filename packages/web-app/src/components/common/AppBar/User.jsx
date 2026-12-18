import {
  Badge,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Box,
  Typography,
  Alert,
  ListItemIcon
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountBoxIcon from '@mui/icons-material/AccountBox';
import BuildIcon from '@mui/icons-material/Build';
import ListAltIcon from '@mui/icons-material/ListAlt';
import { useState, useCallback, forwardRef } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { pathOr } from 'ramda';

import { HelmetIcon } from '@/components/appli/CavingPractice/PracticeIcons';
import AppLink from '@/components/common/AppLink';
import UserAvatar from '@/components/common/UserAvatar';
import {
  useDuplicatesCount,
  useAccount,
  usePendingDocumentsCount,
  usePermissions,
  useUserProperties
} from '@/hooks';
import Translate from '../Translate';

// Constants
const MENU_MIN_WIDTH = 250;

// Non-interactive Menu child: muiSkipListHighlight must be carried by the
// component type, not by its props — otherwise React tries to forward it to
// the DOM and logs a warning.
const NonMenuItem = forwardRef((props, ref) => (
  <Box ref={ref} component="li" role="presentation" {...props} />
));
NonMenuItem.displayName = 'NonMenuItem';
NonMenuItem.muiSkipListHighlight = true;

const UserMenu = ({
  authTokenExpirationDate,
  isAuth,
  userNickname,
  onLoginClick,
  onLogoutClick
}) => {
  const { formatDate, formatMessage, formatTime } = useIntl();
  const [anchorEl, setAnchorEl] = useState(null);
  const userProperties = useUserProperties();
  const permissions = usePermissions();
  const { data: account } = useAccount();
  // Only moderators consume these counters (see showPendingDot below), so
  // gate the queries on the same permission — anonymous users get no request.
  const { data: pendingDocumentsCount = 0 } = usePendingDocumentsCount({
    enabled: permissions.isModerator
  });
  const { data: duplicatesCount = 0 } = useDuplicatesCount({
    enabled: permissions.isModerator
  });

  const userId = pathOr(null, ['id'], userProperties);
  const open = Boolean(anchorEl);
  const hasDashboardAccess =
    permissions.isAdmin || permissions.isModerator || permissions.isLeader;

  // Deliberately narrower than `hasDashboardAccess`: only moderators act on
  // the duplicates and pending-documents queues, so the dot would be noise
  // for admins and leaders even though they can reach the dashboard too.
  const showPendingDot =
    permissions.isModerator && pendingDocumentsCount + duplicatesCount > 0;

  const isSessionExpired = authTokenExpirationDate < Date.now();

  const handleMenu = useCallback(event => {
    setAnchorEl(event.currentTarget);
  }, []);

  const handleClose = useCallback(() => {
    setAnchorEl(null);
  }, []);

  // Before using onLogoutClick(), we need to handle the menu closing
  // to detach the popover menu before the account icon/button changes.
  const handleLogoutClick = useCallback(() => {
    handleClose();
    onLogoutClick();
  }, [handleClose, onLogoutClick]);

  return !isAuth ? (
    <Button color="inherit" onClick={onLoginClick} variant="outlined">
      <Translate>Log in</Translate>
    </Button>
  ) : (
    <>
      <IconButton
        aria-label={formatMessage({ id: 'account of current user' })}
        aria-controls="menu-appbar"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleMenu}
        color="inherit"
        size="large">
        <Badge
          overlap="circular"
          variant="dot"
          color="secondary"
          invisible={!showPendingDot}
          sx={{
            '& .MuiBadge-dot': {
              minWidth: 10,
              height: 10,
              borderRadius: '50%',
              border: '1px solid #fff',
              boxSizing: 'content-box'
            }
          }}>
          <UserAvatar
            username={account?.nickname ?? userNickname}
            src={account?.avatarUrl || undefined}
            alt={account?.nickname ?? userNickname}
          />
        </Badge>
      </IconButton>
      <Menu
        id="menu-appbar"
        disableAutoFocusItem
        anchorEl={anchorEl}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'right'
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: 'right'
        }}
        open={open}
        onClose={handleClose}
        slotProps={{
          list: { disablePadding: true },
          paper: {
            sx: {
              minWidth: MENU_MIN_WIDTH,
              maxWidth: '90vw',
              mt: '4px'
            }
          }
        }}>
        {/* Primary content: User info */}
        <NonMenuItem
          sx={{
            px: 1,
            py: 1,
            bgcolor: 'action.hover',
            borderBottom: 1,
            borderColor: 'divider',
            display: 'flex',
            flexDirection: 'column'
          }}>
          <Typography
            variant="body2"
            sx={{
              color: 'text.primary'
            }}>
            <Translate
              id="Logged as {userNickname}"
              values={{
                userNickname: <strong key="userNickname">{userNickname}</strong>
              }}
            />
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: 'text.secondary'
            }}>
            {formatMessage(
              {
                id: 'Expiration Date: {expirationDate} at {expirationHourAndMinutes}',
                defaultMessage:
                  'Expiration Date: {expirationDate} at {expirationHourAndMinutes}'
              },
              {
                expirationDate: formatDate(authTokenExpirationDate),
                expirationHourAndMinutes: formatTime(authTokenExpirationDate)
              }
            )}
          </Typography>
        </NonMenuItem>

        {/* Primary actions */}
        <MenuItem
          component={AppLink}
          nativeButton={false}
          to="/ui/account"
          disabled={!userId}
          onClick={handleClose}>
          <ListItemIcon>
            <AccountBoxIcon />
          </ListItemIcon>
          <Translate>My Account</Translate>
        </MenuItem>
        <MenuItem
          component={AppLink}
          nativeButton={false}
          to="/ui/caving-practice"
          disabled={!userId}
          onClick={handleClose}>
          <ListItemIcon>
            <HelmetIcon />
          </ListItemIcon>
          <Translate>My caving practice</Translate>
        </MenuItem>
        <MenuItem
          component={AppLink}
          nativeButton={false}
          to="/ui/contributions"
          onClick={handleClose}
          divider={!isSessionExpired}>
          <ListItemIcon>
            <ListAltIcon />
          </ListItemIcon>
          <Translate>My contributions</Translate>
        </MenuItem>
        {hasDashboardAccess && (
          <MenuItem
            component={AppLink}
            nativeButton={false}
            to="/ui/dashboard"
            onClick={handleClose}
            divider={!isSessionExpired}>
            <ListItemIcon>
              <BuildIcon />
            </ListItemIcon>
            <Translate>Management tools</Translate>
            {showPendingDot && (
              <Box
                sx={{
                  ml: 'auto',
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  bgcolor: 'secondary.main'
                }}
              />
            )}
          </MenuItem>
        )}

        {/* Session expired warning */}
        {isSessionExpired && (
          <NonMenuItem sx={{ px: 1, py: '12px' }}>
            <Alert severity="error">
              {formatMessage({
                id: 'Your session has expired: please log in again.'
              })}
            </Alert>
          </NonMenuItem>
        )}

        {/* Secondary actions */}
        <MenuItem onClick={handleLogoutClick}>
          <ListItemIcon>
            <LogoutIcon />
          </ListItemIcon>
          <Translate>Log out</Translate>
        </MenuItem>
      </Menu>
    </>
  );
};

UserMenu.propTypes = {
  authTokenExpirationDate: PropTypes.instanceOf(Date),
  userNickname: PropTypes.string,
  isAuth: PropTypes.bool.isRequired,
  onLoginClick: PropTypes.func.isRequired,
  onLogoutClick: PropTypes.func.isRequired
};

export default UserMenu;
