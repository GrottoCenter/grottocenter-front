import { useLayoutEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Box, Button, IconButton, Stack } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import { CRS, imageOverlay, latLngBounds, map as createMap } from 'leaflet';
import './common/setupLeafletRotate';
import 'leaflet-rotate';
import { getDrawingBounds } from '@/utils/topography';

const clampToSheet = value => Math.max(0, Math.min(1, value));

const TopographyMap = ({ src, alt, width, height, views, viewKey }) => {
  const { formatMessage } = useIntl();
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const fitRef = useRef(null);
  const [overview, setOverview] = useState(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    const bounds = latLngBounds(getDrawingBounds(width, height));
    const overviewZoom = () =>
      Math.log2(
        Math.min(
          Math.max(1, host.clientWidth - 24) / width,
          Math.max(1, host.clientHeight - 24) / height
        )
      );
    const map = createMap(host, {
      crs: CRS.Simple,
      center: bounds.getCenter(),
      zoom: overviewZoom(),
      zoomControl: false,
      // Closing or switching sheets can unmount the pane mid-transition.
      // Apply zoom synchronously so Leaflet saves the final view on teardown.
      zoomAnimation: false,
      attributionControl: false,
      zoomSnap: 0,
      zoomDelta: 0.5,
      rotate: true,
      rotateControl: false,
      touchRotate: false,
      shiftKeyRotate: false,
      maxBoundsViscosity: 1
    });
    mapRef.current = map;
    const savedView = views.get(viewKey);
    let atOverview = !savedView || savedView.atOverview;

    const fit = () => {
      map.setBearing(0);
      map.fitBounds(bounds, { padding: [12, 12], animate: false });
      atOverview = true;
      setOverview(null);
    };
    fitRef.current = fit;

    const updateLimits = () => {
      const minimumZoom = overviewZoom();
      map.setMinZoom(minimumZoom);
      map.setMaxZoom(Math.max(2, minimumZoom + 2));
      // Leave space around the plan so an edge can be inspected at the centre.
      map.setMaxBounds(bounds.pad(0.35));
    };

    updateLimits();
    if (atOverview) fit();
    else {
      map.setView(savedView.center, savedView.zoom, { animate: false });
      map.setBearing(savedView.bearing);
    }
    imageOverlay(src, bounds, { alt }).addTo(map);

    const markView = () => {
      atOverview =
        map.getBearing() === 0 &&
        Math.abs(map.getZoom() - overviewZoom()) < 0.001 &&
        map.getCenter().equals(bounds.getCenter(), 1);
      const visible = map.getBounds();
      const left = clampToSheet(visible.getWest() / width);
      const right = clampToSheet(visible.getEast() / width);
      const top = clampToSheet(-visible.getNorth() / height);
      const bottom = clampToSheet(-visible.getSouth() / height);
      setOverview(
        right - left < 0.99 || bottom - top < 0.99
          ? { left, right, top, bottom }
          : null
      );
    };
    markView();
    map.on('moveend rotate', markView);

    const observer = new ResizeObserver(() => {
      const shouldFit = atOverview;
      const center = map.getCenter();
      map.invalidateSize({ pan: false, debounceMoveend: false });
      updateLimits();
      if (shouldFit) fit();
      else map.setView(center, map.getZoom(), { animate: false });
    });
    observer.observe(host);

    return () => {
      observer.disconnect();
      map.off('moveend rotate', markView);
      views.set(viewKey, {
        center: map.getCenter(),
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        atOverview
      });
      map.remove();
      mapRef.current = null;
      fitRef.current = null;
    };
  }, [src, alt, width, height, views, viewKey]);

  return (
    <>
      <Box sx={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <Box
          ref={hostRef}
          role="region"
          aria-label={alt}
          data-testid="topography-map"
          sx={{
            height: '100%',
            '&&': { bgcolor: 'grey.100' },
            zIndex: 0,
            '& .leaflet-image-layer': { bgcolor: 'white', boxShadow: 1 }
          }}
        />
        {overview && (
          <Box
            aria-hidden="true"
            sx={{
              position: 'absolute',
              insetInlineEnd: theme => theme.spacing(1.5),
              bottom: theme => theme.spacing(1.5),
              boxShadow: 2,
              pointerEvents: 'none',
              bgcolor: 'white',
              lineHeight: 0,
              border: 1,
              borderColor: 'divider',
              maxWidth: { xs: 84, sm: 128 }
            }}>
            <Box
              component="img"
              src={src}
              alt=""
              sx={{
                width: 'auto',
                height: 'auto',
                maxWidth: '100%',
                maxHeight: { xs: 84, sm: 128 }
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                border: 2,
                borderColor: 'primary.main',
                bgcolor: 'action.selected',
                left: `${overview.left * 100}%`,
                right: `${(1 - overview.right) * 100}%`,
                top: `${overview.top * 100}%`,
                bottom: `${(1 - overview.bottom) * 100}%`
              }}
            />
          </Box>
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        sx={{
          alignItems: 'center',
          justifyContent: 'center',
          borderTop: 1,
          borderColor: 'divider',
          py: 0.5,
          pb: 'max(4px, env(safe-area-inset-bottom))'
        }}>
        <IconButton
          aria-label={formatMessage({ id: 'Zoom out' })}
          onClick={() => mapRef.current?.zoomOut()}
          sx={{ width: 44, height: 44 }}>
          <RemoveIcon />
        </IconButton>
        <IconButton
          aria-label={formatMessage({ id: 'Zoom in' })}
          onClick={() => mapRef.current?.zoomIn()}
          sx={{ width: 44, height: 44 }}>
          <AddIcon />
        </IconButton>
        <Button
          variant="text"
          startIcon={<FitScreenIcon />}
          onClick={() => fitRef.current?.()}
          sx={{ minHeight: 44, textTransform: 'none' }}>
          {formatMessage({ id: 'topography.fit' })}
        </Button>
        <IconButton
          title={formatMessage({ id: 'topography.rotate' })}
          aria-label={formatMessage({ id: 'topography.rotate' })}
          onClick={() => {
            const map = mapRef.current;
            if (map) map.setBearing(map.getBearing() + 90);
          }}
          sx={{ width: 44, height: 44 }}>
          <RotateRightIcon />
        </IconButton>
      </Stack>
    </>
  );
};

TopographyMap.propTypes = {
  src: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number.isRequired,
  views: PropTypes.instanceOf(Map).isRequired,
  viewKey: PropTypes.string.isRequired
};

export default TopographyMap;
