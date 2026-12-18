import { Button } from '@mui/material';
import MapIcon from '@mui/icons-material/Map';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import AppLink from '../AppLink';
import { SECTION_TITLE_ACTION_BUTTON_SX } from '../sectionActionButtonStyles';

const MAP_ZOOM = 16;

const OpenMapButton = ({ latitude, longitude, entityType, entityId }) => {
  const { formatMessage } = useIntl();
  const popup =
    entityId && entityType ? `?entity=${entityType}:${entityId}` : '';

  return (
    <Button
      component={AppLink}
      nativeButton={false}
      to={`/ui/map/${latitude},${longitude},${MAP_ZOOM}${popup}`}
      openInNewTabDesktop
      variant="outlined"
      size="small"
      startIcon={<MapIcon />}
      sx={[
        SECTION_TITLE_ACTION_BUTTON_SX,
        {
          marginInlineStart: 'auto',
          minWidth: 0,
          textAlign: 'start'
        }
      ]}>
      {formatMessage({ id: 'Open map' })}
    </Button>
  );
};

OpenMapButton.propTypes = {
  latitude: PropTypes.number.isRequired,
  longitude: PropTypes.number.isRequired,
  entityType: PropTypes.oneOf(['entrance', 'point']),
  entityId: PropTypes.number
};

export default OpenMapButton;
