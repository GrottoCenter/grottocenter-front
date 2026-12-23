import { useEffect, useId, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import {
  Button,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutlined';
import ReplayIcon from '@mui/icons-material/Replay';

import OfflineDisabled from '@/components/common/OfflineDisabled';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { PracticeEntrancePropTypes } from '@/types/person.type';
import { VISITED, GOAL, NONE } from '@/utils/entrancePractice';
import {
  GOAL_MARKER_COLOR,
  VISITED_MARKER_COLOR
} from '@/components/common/Maps/common/mapMarkerColors';
import { GoalIcon, HelmetIcon } from './PracticeIcons';

const labels = {
  [NONE]: 'practice.markAs',
  [GOAL]: 'practice.goal',
  [VISITED]: 'entrance.visited'
};

const EntrancePracticeButton = ({
  entrance,
  status,
  isSaving,
  updateStatus,
  isProfileError = false,
  retryProfile,
  onMoved
}) => {
  const { formatMessage } = useIntl();
  const isOnline = useOnlineStatus();
  const menuId = useId();
  const trigger = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const isBusy = isSaving || (!status && !isProfileError);
  const isVisited = status === VISITED;
  const isGoal = status === GOAL;

  const [shouldRestoreFocus, setShouldRestoreFocus] = useState(false);

  // The write can resolve before React Query re-enables the button.
  useEffect(() => {
    if (!shouldRestoreFocus || isBusy) return;
    if (document.activeElement === document.body) {
      trigger.current?.focus({ preventScroll: true });
    }
    setShouldRestoreFocus(false);
  }, [isBusy, shouldRestoreFocus]);

  const select = async next => {
    setIsOpen(false);
    if (!isOnline || isBusy) return;
    try {
      const changed = await updateStatus(entrance, next, {
        expectedStatus: status
      });
      if (changed && onMoved) {
        onMoved();
        return;
      }
    } catch {
      // The mutation reports the API error.
    }
    setShouldRestoreFocus(true);
  };

  let label = labels[status] ?? 'Loading ...';
  let icon;
  if (isProfileError) {
    label = 'Retry';
    icon = <ReplayIcon />;
  } else if (status === NONE) icon = <HelmetIcon />;
  else if (isGoal) icon = <GoalIcon />;
  else if (isVisited)
    icon = <CheckCircleIcon data-testid="entrance-visited-check-icon" />;

  return (
    <>
      <OfflineDisabled>
        {onMoved ? (
          <IconButton
            ref={trigger}
            aria-label={formatMessage(
              { id: 'practice.actions' },
              { name: entrance.name || entrance.id }
            )}
            aria-haspopup="menu"
            aria-expanded={isOpen}
            aria-controls={isOpen ? menuId : undefined}
            loading={isSaving}
            disabled={!isOnline || isBusy}
            onClick={() => setIsOpen(true)}>
            <MoreVertIcon />
          </IconButton>
        ) : (
          <Button
            ref={trigger}
            data-testid="entrance-practice"
            aria-haspopup={status ? 'menu' : undefined}
            aria-expanded={isOpen}
            aria-controls={isOpen ? menuId : undefined}
            loading={isBusy}
            loadingPosition="start"
            disabled={!isOnline || isBusy}
            onClick={
              isProfileError ? () => retryProfile() : () => setIsOpen(true)
            }
            size="small"
            variant={isVisited || isGoal ? 'contained' : 'outlined'}
            disableElevation
            color={isVisited ? 'success' : 'primary'}
            startIcon={icon}
            endIcon={status ? <ExpandMoreIcon /> : undefined}
            sx={{
              transitionProperty: 'box-shadow',
              ...(isGoal && {
                bgcolor: GOAL_MARKER_COLOR,
                color: 'common.white'
              })
            }}>
            {formatMessage({ id: label })}
          </Button>
        )}
      </OfflineDisabled>
      {isOpen && (
        <Menu
          id={menuId}
          anchorEl={trigger.current}
          sx={{ zIndex: theme => theme.zIndex.snackbar + 1 }}
          open
          onClose={() => setIsOpen(false)}
          slotProps={{
            list: {
              sx: { '& .MuiListItemIcon-root': { color: 'inherit' } },
              'aria-label': formatMessage(
                { id: 'practice.actions' },
                { name: entrance.name || entrance.id }
              )
            }
          }}>
          {!isGoal && (
            <MenuItem
              sx={{ color: GOAL_MARKER_COLOR }}
              onClick={() => select(GOAL)}>
              <ListItemIcon>
                <GoalIcon />
              </ListItemIcon>
              {formatMessage({
                id: isVisited ? 'practice.backToGoal' : 'practice.markGoal'
              })}
            </MenuItem>
          )}
          {!isVisited && (
            <MenuItem
              sx={{ color: VISITED_MARKER_COLOR }}
              onClick={() => select(VISITED)}>
              <ListItemIcon>
                <CheckCircleIcon />
              </ListItemIcon>
              {formatMessage({ id: 'entrance.markAsVisited' })}
            </MenuItem>
          )}
          {status !== NONE && (
            <MenuItem sx={{ color: 'error.main' }} onClick={() => select(NONE)}>
              <ListItemIcon>
                <RemoveCircleOutlineIcon />
              </ListItemIcon>
              {formatMessage({
                id: isGoal ? 'practice.removeGoal' : 'practice.removeVisited'
              })}
            </MenuItem>
          )}
        </Menu>
      )}
    </>
  );
};

EntrancePracticeButton.propTypes = {
  entrance: PracticeEntrancePropTypes.isRequired,
  status: PropTypes.oneOf([NONE, GOAL, VISITED]),
  isSaving: PropTypes.bool.isRequired,
  updateStatus: PropTypes.func.isRequired,
  isProfileError: PropTypes.bool,
  retryProfile: PropTypes.func,
  onMoved: PropTypes.func
};

export default EntrancePracticeButton;
