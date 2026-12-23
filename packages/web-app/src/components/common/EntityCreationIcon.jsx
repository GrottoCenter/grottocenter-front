import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import AddCircleIcon from '@mui/icons-material/AddCircle';
import CustomIcon from './CustomIcon';

const EntityCreationIcon = ({
  iconType,
  size = 35,
  BadgeIcon = AddCircleIcon
}) => (
  <Box
    sx={{
      position: 'relative',
      display: 'inline-flex',
      flexShrink: 0,
      width: size,
      height: size,
      // The frame owns the badge position; CustomIcon's trailing margin must
      // not widen it and push the badge away from the card's corner.
      '& > span': { m: 0 }
    }}>
    <CustomIcon type={iconType} size={size} />
    <Box
      sx={theme => ({
        position: 'absolute',
        top: theme.spacing(-0.5),
        right: theme.spacing(-0.5),
        display: 'flex',
        // Keep the backing opaque even when the disabled colour is translucent.
        bgcolor: 'background.paper',
        borderRadius: '50%'
      })}>
      <BadgeIcon
        sx={{
          fontSize: 16,
          // AddCircle includes its own disc. Give plain glyphs the same frame.
          ...(BadgeIcon === AddCircleIcon
            ? {
                color: 'secondary.main',
                '.Mui-disabled &': { color: 'action.disabled' }
              }
            : {
                color: 'common.white',
                bgcolor: 'secondary.main',
                border: '1px solid',
                borderRadius: '50%',
                boxSizing: 'border-box',
                '.Mui-disabled &': { bgcolor: 'action.disabled' }
              })
        }}
      />
    </Box>
  </Box>
);

EntityCreationIcon.propTypes = {
  BadgeIcon: PropTypes.elementType,
  iconType: PropTypes.string.isRequired,
  size: PropTypes.number
};

export default EntityCreationIcon;
