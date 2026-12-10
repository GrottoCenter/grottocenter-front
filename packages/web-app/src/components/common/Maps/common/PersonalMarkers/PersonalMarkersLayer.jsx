import { useState } from 'react';
import PropTypes from 'prop-types';
import { Marker, useMap } from 'react-leaflet';
import * as L from 'leaflet';
import { useIntl } from 'react-intl';
import {
  Box,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography
} from '@mui/material';
import { AddLocationAlt, DeleteOutlined } from '@mui/icons-material';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import OfflineDisabled from '@/components/common/OfflineDisabled';
import personalMarkerIcon from './personalMarkerIcon';

const PersonalMarkersLayer = ({ markers, isOnline, onDelete, onConvert }) => {
  const map = useMap();
  const { formatMessage } = useIntl();
  const [menu, setMenu] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const selectedMarker = markers.find(marker => marker.id === menu?.id);
  const markerToDelete = markers.find(marker => marker.id === deleteId);
  const label = formatMessage({ id: 'Personal marker' });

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

  const handleDelete = () => {
    if (onDelete(deleteId)) setDeleteId(null);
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
              if (
                event.originalEvent.key === 'Enter' ||
                event.originalEvent.key === ' '
              ) {
                handleOpen(event, marker);
              }
            }
          }}
        />
      ))}
      <Menu
        open={Boolean(selectedMarker)}
        onClose={() => setMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={menu?.anchor}>
        <Box sx={{ px: 2, py: 1, maxWidth: 320 }}>
          <Typography variant="subtitle2">{label}</Typography>
          <Typography variant="body2" color="text.secondary">
            {formatMessage({ id: 'personalMarkers.localNotice' })}
          </Typography>
        </Box>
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
              <AddLocationAlt fontSize="small" />
            </ListItemIcon>
            <ListItemText>
              {formatMessage({ id: 'Convert to an entrance' })}
            </ListItemText>
          </MenuItem>
        </OfflineDisabled>
        <MenuItem
          data-testid="personal-marker-delete"
          onClick={() => {
            setDeleteId(selectedMarker.id);
            setMenu(null);
          }}
          sx={{ minHeight: { xs: 44, sm: 44 } }}>
          <ListItemIcon>
            <DeleteOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText>{formatMessage({ id: 'Delete' })}</ListItemText>
        </MenuItem>
      </Menu>
      {markerToDelete && (
        <ConfirmationDialog
          open
          title={formatMessage({ id: 'Delete personal marker?' })}
          confirmLabel={formatMessage({ id: 'Delete' })}
          confirmTestId="personal-marker-delete-confirm"
          color="error"
          onClose={() => setDeleteId(null)}
          onConfirm={handleDelete}>
          {formatMessage({ id: 'personalMarkers.deleteConfirmation' })}
        </ConfirmationDialog>
      )}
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
  onDelete: PropTypes.func.isRequired,
  onConvert: PropTypes.func.isRequired
};

export default PersonalMarkersLayer;
