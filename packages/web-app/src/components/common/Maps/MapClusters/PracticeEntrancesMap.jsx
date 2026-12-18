import { useEffect, useMemo, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import { useIntl } from 'react-intl';
import { Card } from '@mui/material';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import { isMobile } from 'react-device-detect';
import PropTypes from 'prop-types';
import Alert from '@/components/common/Alert';
import { OrganizationSimplePropTypes } from '@/types/organization.type';
import {
  GOAL,
  VISITED,
  hasPracticeCoordinates
} from '@/utils/entrancePractice';
import { PracticeEntrancePropTypes } from '@/types/person.type';
import DataDisplayControl from './DataDisplayControl';
import { ControlToggleButton } from './controlStyles';
import CustomControl from '../common/CustomControl';
import CustomMapContainer from '../common/MapContainer';
import PracticeOverlay from './PracticeOverlay';

const fitMap = (map, bounds) =>
  map?.fitBounds(bounds, { padding: [60, 55], maxZoom: 16, animate: false });

// Fit only the initial selection. Filters and refetches preserve the viewport.
//
// The map often mounts inside a tab or a collapsible whose Leaflet container is
// still zero-sized or mid-animation. fitBounds against such a stale viewport lands
// on wrong coordinates (≈0,0, open ocean) — and a one-shot fit would stay there
// until a full page reload. So we fit only once the container has a real size, and
// re-fit on every Leaflet `resize` (CustomMapContainer emits these via invalidateSize
// as the container settles to its final size) until the user takes over.
const InitialBounds = ({ bounds, isLoadingOrganizations, selection }) => {
  const map = useMap();
  // Membership details may arrive later than the entrance lists. Include
  // those in the initial fit only until navigation or filtering begins.
  const initial = useRef(selection);
  const settledBounds = useRef(null);
  const isProgrammaticRef = useRef(false);

  useEffect(() => {
    if (initial.current !== selection) return undefined;
    if (settledBounds.current && settledBounds.current !== bounds)
      return undefined;
    if (!isLoadingOrganizations) settledBounds.current = bounds;
    if (!bounds.length) return undefined;

    const fit = () => {
      const { x, y } = map.getSize();
      if (x === 0 || y === 0) return; // container not laid out yet
      isProgrammaticRef.current = true;
      fitMap(map, bounds);
      isProgrammaticRef.current = false;
    };

    // Stop auto-fitting once the user interacts — but ignore the move events our
    // own fitBounds emits (synchronous thanks to animate: false, so the guard holds).
    const stopAutoFit = () => {
      if (isProgrammaticRef.current) return;
      initial.current = null;
      map.off('resize', fit);
      map.off('dragstart zoomstart', stopAutoFit);
    };

    fit(); // immediate, in case the container is already sized
    map.on('resize', fit);
    map.on('dragstart zoomstart', stopAutoFit);

    return () => {
      map.off('resize', fit);
      map.off('dragstart zoomstart', stopAutoFit);
    };
  }, [map, bounds, isLoadingOrganizations, selection]);

  return null;
};

InitialBounds.propTypes = {
  selection: PropTypes.shape({
    goals: PropTypes.arrayOf(PracticeEntrancePropTypes),
    visited: PropTypes.arrayOf(PracticeEntrancePropTypes),
    showOrganizations: PropTypes.bool.isRequired
  }).isRequired,
  isLoadingOrganizations: PropTypes.bool.isRequired,
  bounds: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)).isRequired
};

const PracticeEntrancesMap = ({
  goals,
  visited,
  organizations,
  isLoadingOrganizations
}) => {
  const { formatMessage } = useIntl();
  const mapRef = useRef(null);
  const [showGoals, setShowGoals] = useState(true);
  const [showVisited, setShowVisited] = useState(true);
  const [showOrganizations, setShowOrganizations] = useState(true);
  const visibleGoals = showGoals ? goals : null;
  const visibleVisited = showVisited ? visited : null;
  const visibleOrganizations = showOrganizations ? organizations : null;
  const selection = useMemo(
    () => ({
      goals: visibleGoals,
      visited: visibleVisited,
      showOrganizations
    }),
    [visibleGoals, visibleVisited, showOrganizations]
  );
  const bounds = useMemo(
    () =>
      [
        ...(visibleGoals ?? []),
        ...(visibleVisited ?? []),
        ...(visibleOrganizations ?? [])
      ]
        .filter(hasPracticeCoordinates)
        .map(item => [item.latitude, item.longitude]),
    [visibleGoals, visibleVisited, visibleOrganizations]
  );
  const fitLabel = formatMessage({ id: 'practice.fit' });

  return (
    <Card sx={{ p: { xs: 1, sm: 2 } }} data-testid="practice-map">
      <CustomMapContainer
        wholePage={false}
        rounded
        mapRef={mapRef}
        center={bounds[0] ?? [20, 0]}
        zoom={2}
        dragging={!isMobile}
        scrollWheelZoom={false}>
        <InitialBounds
          bounds={bounds}
          isLoadingOrganizations={isLoadingOrganizations}
          selection={selection}
        />
        <DataDisplayControl
          isPracticeMap
          useLeafletControl
          selectedLayers={{ organizations: showOrganizations }}
          toggleLayer={() => setShowOrganizations(value => !value)}
          showGoals={showGoals}
          setShowGoals={setShowGoals}
          showVisited={showVisited}
          setShowVisited={setShowVisited}
        />
        <CustomControl
          useLeafletControl
          containerClassName="leaflet-control-layers leaflet-control">
          <ControlToggleButton
            type="button"
            className="leaflet-control-layers-toggle"
            aria-label={fitLabel}
            title={fitLabel}
            disabled={!bounds.length}
            onClick={() => fitMap(mapRef.current, bounds)}
            sx={{
              '&:hover': { bgcolor: 'action.hover' },
              color: theme => theme.palette.mapControlIcon
            }}>
            <CenterFocusStrongIcon />
          </ControlToggleButton>
        </CustomControl>
        <PracticeOverlay layer="organization" items={visibleOrganizations} />
        <PracticeOverlay layer={GOAL} items={visibleGoals} />
        <PracticeOverlay layer={VISITED} items={visibleVisited} />
      </CustomMapContainer>
      {!bounds.length && !isLoadingOrganizations && (
        <Alert
          severity="info"
          content={formatMessage({
            id:
              visibleGoals?.length || visibleVisited?.length
                ? 'practice.noCoordinates'
                : 'No results'
          })}
        />
      )}
    </Card>
  );
};
PracticeEntrancesMap.propTypes = {
  goals: PropTypes.arrayOf(PracticeEntrancePropTypes).isRequired,
  visited: PropTypes.arrayOf(PracticeEntrancePropTypes).isRequired,
  organizations: PropTypes.arrayOf(OrganizationSimplePropTypes).isRequired,
  isLoadingOrganizations: PropTypes.bool.isRequired
};
export default PracticeEntrancesMap;
