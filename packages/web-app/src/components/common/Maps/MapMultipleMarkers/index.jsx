import { useCallback, useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { useMap } from 'react-leaflet';
import { isMobile } from 'react-device-detect';
import CustomMapContainer from '../common/MapContainer';
import useMarkers from '../common/Markers/useMarkers';
import { toTooltipHtml } from '../common/Markers/tooltipHelpers';
import { EntrancePinMarker } from '../common/Markers/Components/LocalEntranceMarker';
import MeasureControl from '../common/MeasureControl';
import WaypointControl from '../common/Waypoint/WaypointControl';

export const filterValidPositions = positions =>
  (positions ?? []).filter(
    e => Number.isFinite(e.latitude) && Number.isFinite(e.longitude)
  );

const MultipleMarkers = ({ validPositions, markerIcon, tooltipContent }) => {
  const map = useMap();
  const previousCoordinates = useRef(null);
  const shouldReplaceMarker = useCallback(
    (previous, next) =>
      previous.latitude !== next.latitude ||
      previous.longitude !== next.longitude ||
      toTooltipHtml(tooltipContent(previous)) !==
        toTooltipHtml(tooltipContent(next)) ||
      (typeof markerIcon === 'function' &&
        markerIcon(previous) !== markerIcon(next)),
    [markerIcon, tooltipContent]
  );
  const updateMarkers = useMarkers({
    icon: markerIcon,
    tooltipContent,
    shouldReplaceMarker
  });

  useEffect(() => {
    if (validPositions.length === 0) return undefined;
    updateMarkers(validPositions);

    const latLngs = validPositions.map(p => [p.latitude, p.longitude]);
    const fitBounds = () =>
      map.fitBounds(latLngs, { padding: [40, 40], maxZoom: 16 });
    const coordinates = JSON.stringify(latLngs);
    // Associated entrances can arrive after the initial point has been drawn.
    if (previousCoordinates.current !== coordinates) {
      previousCoordinates.current = coordinates;
      // The new data can also resize the map before its resize observer runs.
      map.invalidateSize({ animate: false, pan: false });
      fitBounds();
    }

    const container = map.getContainer();
    let wasHidden = container.clientWidth === 0 || container.clientHeight === 0;

    // Re-fit bounds each time the map transitions from hidden to visible.
    // The one-shot pattern broke tab navigation: invalidateSize() fires 'resize'
    // when returning to the tab, but the listener had already been removed.
    const onResize = () => {
      const { clientWidth, clientHeight } = container;
      const isVisible = clientWidth > 0 && clientHeight > 0;
      if (wasHidden && isVisible) fitBounds();
      wasHidden = !isVisible;
    };

    map.on('resize', onResize);
    return () => map.off('resize', onResize);
  }, [map, validPositions, updateMarkers]);

  return null;
};

const markerIconType = PropTypes.oneOfType([
  PropTypes.shape({}),
  PropTypes.func
]);

MultipleMarkers.propTypes = {
  validPositions: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  markerIcon: markerIconType.isRequired,
  tooltipContent: PropTypes.func.isRequired
};

const entranceTooltip = entrance => entrance.name;

const MapMultipleMarkers = ({
  style,
  sx,
  zoom,
  positions,
  markerIcon = EntrancePinMarker,
  tooltipContent = entranceTooltip
}) => {
  const validPositions = useMemo(
    () => filterValidPositions(positions),
    [positions]
  );
  if (validPositions.length === 0) return null;

  return (
    <CustomMapContainer
      wholePage={false}
      rounded
      dragging={!isMobile} // For usability only use two fingers drag/zoom on mobile
      scrollWheelZoom={false}
      style={style}
      sx={sx}
      zoom={zoom || 14}
      // Field-navigation helpers, only in fullscreen. The compass part of the
      // control self-degrades on non-touch devices.
      isLocationControlInFullscreen>
      <MultipleMarkers
        validPositions={validPositions}
        markerIcon={markerIcon}
        tooltipContent={tooltipContent}
      />
      <MeasureControl />
      <WaypointControl />
    </CustomMapContainer>
  );
};

MapMultipleMarkers.propTypes = {
  positions: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  style: PropTypes.shape({}),
  sx: PropTypes.shape({}),
  zoom: PropTypes.number,
  markerIcon: markerIconType,
  tooltipContent: PropTypes.func
};

export default MapMultipleMarkers;
