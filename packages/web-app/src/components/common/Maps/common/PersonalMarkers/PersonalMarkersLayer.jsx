import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { useIntl } from 'react-intl';
import {
  Box,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography
} from '@mui/material';
import DeleteForeverIcon from '@mui/icons-material/DeleteForeverRounded';
import EntityCreationIcon from '@/components/common/EntityCreationIcon';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import personalMarkerIcon from './personalMarkerIcon';

const isActivationKey = ({ originalEvent }) =>
  originalEvent.key === 'Enter' || originalEvent.key === ' ';

const PersonalMarkersLayer = ({
  markers,
  isOnline,
  isDeleting,
  onDelete,
  onConvert
}) => {
  const map = useMap();
  const { formatMessage } = useIntl();
  const [menu, setMenu] = useState(null);
  const pendingActivation = useRef(null);
  const selectedMarker = markers.find(marker => marker.id === menu?.id);
  const label = formatMessage({ id: 'Personal marker' });

  useEffect(() => {
    const container = map.getContainer();
    const cancelActivation = () => {
      pendingActivation.current = null;
    };
    container.addEventListener('focusout', cancelActivation);
    return () => container.removeEventListener('focusout', cancelActivation);
  }, [map]);

  const handleOpen = (event, marker) => {
    event.originalEvent?.preventDefault();
    L.DomEvent.stopPropagation(event);
    const point = map.latLngToContainerPoint([marker.lat, marker.lng]);
    const rect = map.getContainer().getBoundingClientRect();
    setMenu({
      id: marker.id,
      anchor: {
        top: rect.top + point.y,
        left: rect.left + point.x
      }
    });
  };

  const handleDelete = async () => {
    if (selectedMarker && (await onDelete(selectedMarker.id))) {
      setMenu(current => (current === menu ? null : current));
    }
  };

  return (
    <>
      {markers.map(marker => (
        <Marker
          key={marker.id}
          position={[marker.lat, marker.lng]}
          icon={personalMarkerIcon}
          title={label}
          alt={label}
          zIndexOffset={1500}
          eventHandlers={{
            click: event => handleOpen(event, marker),
            contextmenu: event => handleOpen(event, marker),
            keydown: event => {
              if (!isActivationKey(event)) return;
              event.originalEvent.preventDefault();
              L.DomEvent.stopPropagation(event);
              if (!event.originalEvent.repeat) {
                pendingActivation.current = {
                  id: marker.id,
                  key: event.originalEvent.key
                };
              }
            },
            keyup: event => {
              const activation = pendingActivation.current;
              // Focus can return here while a menu item is handling Enter.
              if (
                activation?.id !== marker.id ||
                activation.key !== event.originalEvent.key
              )
                return;
              pendingActivation.current = null;
              handleOpen(event, marker);
            }
          }}
        />
      ))}
      <Menu
        open={Boolean(selectedMarker)}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={menu?.anchor}
        slotProps={{ list: { 'aria-label': label, disablePadding: true } }}>
        <Box
          component="li"
          role="presentation"
          sx={{ px: 2, py: 1, maxWidth: 320 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 'fontWeightBold' }}>
            {label}
          </Typography>
        </Box>
        <Divider component="li" />
        <OfflineDisabled fullWidth>
          <MenuItem
            disabled={!isOnline}
            data-testid="personal-marker-convert"
            onClick={() => {
              setMenu(null);
              onConvert(selectedMarker);
            }}
            sx={{ minHeight: { xs: 44, sm: 44 } }}>
            <ListItemIcon>
              <EntityCreationIcon iconType="entrance" size={20} />
            </ListItemIcon>
            <ListItemText>
              {formatMessage({ id: 'Convert to an entrance' })}
            </ListItemText>
          </MenuItem>
        </OfflineDisabled>
        <OfflineDisabled fullWidth>
          <MenuItem
            data-testid="personal-marker-delete"
            disabled={!isOnline || isDeleting}
            onClick={handleDelete}
            sx={{ minHeight: { xs: 44, sm: 44 } }}>
            <ListItemIcon>
              <DeleteForeverIcon color="error" fontSize="small" />
            </ListItemIcon>
            <ListItemText>{formatMessage({ id: 'Delete' })}</ListItemText>
          </MenuItem>
        </OfflineDisabled>
      </Menu>
    </>
  );
};

PersonalMarkersLayer.propTypes = {
  markers: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      lat: PropTypes.number.isRequired,
      lng: PropTypes.number.isRequired
    })
  ).isRequired,
  isOnline: PropTypes.bool.isRequired,
  isDeleting: PropTypes.bool.isRequired,
  onDelete: PropTypes.func.isRequired,
  onConvert: PropTypes.func.isRequired
};

export default PersonalMarkersLayer;
