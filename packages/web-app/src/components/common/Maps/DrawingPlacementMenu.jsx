import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Box, Menu, MenuItem, ListItemIcon } from '@mui/material';
import LinkIcon from '@mui/icons-material/Link';
import EntityIcon from '@/components/common/EntityCreationIcon';

export const PLACEMENT_ACTIONS = ['associate', 'new'];
const CROSSHAIR_PATH = 'M10 2V7 M10 13V18 M2 10H7 M13 10H18';
const MENU_OFFSET = 12; // Clear the 10px radius of the crosshair.
export const placementIcon = mode => (
  <EntityIcon
    iconType="point"
    size={20}
    BadgeIcon={mode === 'associate' ? LinkIcon : undefined}
  />
);

export const placementLabel = mode =>
  mode === 'associate' ? 'drawing.associatePoint' : 'drawing.newPoint';

const DrawingPlacementMenu = ({ menu, onClose, onPlace }) => {
  const { formatMessage: t } = useIntl();
  const opensLeft = menu.left > window.innerWidth / 2;
  const opensUp = menu.top > window.innerHeight / 2;

  return (
    <>
      <Box
        component="svg"
        aria-hidden="true"
        data-testid="drawing-crosshair"
        width={20}
        height={20}
        strokeLinecap="square"
        style={{ top: menu.top, left: menu.left }}
        sx={{
          position: 'fixed',
          transform: 'translate(-50%, -50%)',
          color: 'secondary.main',
          zIndex: 2,
          '&&': { pointerEvents: 'none' }
        }}>
        <path d={CROSSHAIR_PATH} stroke="white" strokeWidth={4} />
        <path d={CROSSHAIR_PATH} stroke="currentColor" strokeWidth={2} />
      </Box>
      <Menu
        open
        anchorReference="anchorPosition"
        anchorPosition={{
          top: menu.top + (opensUp ? -MENU_OFFSET : MENU_OFFSET),
          left: menu.left + (opensLeft ? -MENU_OFFSET : MENU_OFFSET)
        }}
        transformOrigin={{
          vertical: opensUp ? 'bottom' : 'top',
          horizontal: opensLeft ? 'right' : 'left'
        }}
        onClose={onClose}>
        {PLACEMENT_ACTIONS.map(mode => (
          <MenuItem
            key={mode}
            data-testid={`drawing-${mode}`}
            onClick={() => onPlace(mode)}>
            <ListItemIcon>{placementIcon(mode)}</ListItemIcon>
            {t({ id: placementLabel(mode) })}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};
DrawingPlacementMenu.propTypes = {
  menu: PropTypes.shape({
    left: PropTypes.number.isRequired,
    top: PropTypes.number.isRequired
  }).isRequired,
  onClose: PropTypes.func.isRequired,
  onPlace: PropTypes.func.isRequired
};
export default DrawingPlacementMenu;
