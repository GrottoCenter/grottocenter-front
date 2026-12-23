import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Map as LeafletMap, Marker } from 'leaflet';
import { Box, Button, Stack, Paper, Popper, Typography } from '@mui/material';
import FormSubmissionError from '@/components/common/FormSubmissionError';
import OpenWith from '@mui/icons-material/OpenWith';

// Keep clear of the viewer toolbar and zoom controls. The handle extends
// above the marker, while the tip marks the precise location below it.
const padding = { top: 66, bottom: 76, left: 12, right: 12 };
const modifiers = [
  {
    name: 'offset',
    options: { offset: ({ placement }) => [0, placement === 'top' ? 34 : 14] }
  },
  { name: 'flip', options: { padding } },
  {
    name: 'preventOverflow',
    options: { padding, altAxis: true, tether: false }
  },
  { name: 'arrow', options: { padding: 12 } }
];

const DrawingMove = ({
  map,
  marker,
  busy,
  error,
  disabled,
  onCancel,
  onConfirm
}) => {
  const { formatMessage } = useIntl();
  const popper = useRef(null);
  const [dragging, setDragging] = useState(false);
  const element = marker?.getElement();

  useEffect(() => {
    if (!marker) return undefined;
    const update = () => popper.current?.update();
    const start = () => setDragging(true);
    const end = () => {
      update();
      setDragging(false);
    };
    map.on('move', update);
    marker.on('dragstart', start);
    marker.on('dragend', end);
    return () => {
      map.off('move', update);
      marker.off('dragstart', start);
      marker.off('dragend', end);
    };
  }, [map, marker]);

  if (!element) return null;
  return (
    <>
      {createPortal(
        <Box
          data-testid="drawing-move-handle"
          sx={{
            display: 'grid',
            placeItems: 'center',
            position: 'absolute',
            bottom: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '2px solid white',
            boxShadow: 3,
            bgcolor: 'secondary.main',
            color: 'common.white',
            cursor: busy ? 'wait' : 'grab',
            '&:active': { cursor: 'grabbing' }
          }}>
          <OpenWith />
        </Box>,
        element
      )}
      <Popper
        open
        disablePortal
        anchorEl={element}
        popperRef={popper}
        placement="top"
        modifiers={modifiers}
        sx={{
          zIndex: 2,
          visibility: dragging ? 'hidden' : 'visible',
          width: 'min(18rem, 92vw)',
          '& [data-popper-arrow]': { bottom: -6 },
          '&[data-popper-placement="bottom"] [data-popper-arrow]': { top: -6 }
        }}>
        <Paper
          elevation={5}
          data-testid="drawing-move-panel"
          sx={{ p: 1.5, borderRadius: 2 }}>
          <Box data-popper-arrow>
            <Box
              sx={{
                width: 12,
                height: 12,
                bgcolor: 'background.paper',
                transform: 'rotate(45deg)'
              }}
            />
          </Box>
          <Typography variant="body2">
            {formatMessage({ id: 'drawing.moveHint' })}
          </Typography>
          <Stack
            direction="row"
            sx={{
              justifyContent: 'flex-end',
              flexWrap: 'wrap',
              gap: 1,
              mt: 1
            }}>
            <Button
              variant="text"
              size="small"
              disabled={busy}
              onClick={onCancel}>
              {formatMessage({ id: 'Cancel' })}
            </Button>
            <Button
              variant="contained"
              size="small"
              loading={busy}
              disabled={disabled}
              onClick={onConfirm}>
              {formatMessage({ id: 'Confirm' })}
            </Button>
          </Stack>
          <FormSubmissionError error={error} />
        </Paper>
      </Popper>
    </>
  );
};

DrawingMove.propTypes = {
  map: PropTypes.instanceOf(LeafletMap).isRequired,
  marker: PropTypes.instanceOf(Marker),
  busy: PropTypes.bool.isRequired,
  error: FormSubmissionError.propTypes.error,
  disabled: PropTypes.bool.isRequired,
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired
};

export default DrawingMove;
