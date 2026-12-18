import { useCallback, useEffect, useMemo } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import L from 'leaflet';
import { GOAL_PATH } from '@/components/appli/CavingPractice/PracticeIcons';
import useOpenLink from '@/hooks/useOpenLink';
import { getOrganizationIconSource } from '@/utils/organizationIcons';
import { entranceIcon } from '@/assets/icons';
import {
  GOAL,
  VISITED,
  hasPracticeCoordinates
} from '@/utils/entrancePractice';
import { PracticeEntrancePropTypes } from '@/types/person.type';
import { getOrganizationMarker } from '../common/Markers/Components/OrganizationMarker';
import {
  GOAL_MARKER_COLOR,
  VISITED_MARKER_COLOR
} from '../common/mapMarkerColors';
import useMarkers from '../common/Markers/useMarkers';
import { makeIconTooltip } from '../common/Markers/tooltipHelpers';
import {
  MAP_MARKER_OUTLINE_COLOR,
  MAP_MARKER_OUTLINE_WIDTH
} from '../common/mapMarkerOutline';

const makePin = (status, fill, symbol) =>
  L.divIcon({
    className: `${status}-badge`,
    html: `<svg aria-hidden="true" style="overflow:visible;filter:drop-shadow(0 1px 2px #0007)" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 32" width="24" height="32">
    <path d="M12 0C6 0 2 4.5 2 10c0 7 10 22 10 22s10-15 10-22C22 4.5 18 0 12 0Z" fill="${fill}" stroke="${MAP_MARKER_OUTLINE_COLOR}" stroke-width="${MAP_MARKER_OUTLINE_WIDTH}"/>
    <path transform="translate(4 2) scale(.67)" fill="white" d="${symbol}"/>
  </svg>`,
    iconSize: [24, 32],
    // Leave the circle marker underneath clickable on the general map.
    iconAnchor: [12, 42],
    tooltipAnchor: [12, -28]
  });

const pins = {
  organization: getOrganizationMarker,
  [GOAL]: makePin(GOAL, GOAL_MARKER_COLOR, GOAL_PATH),
  [VISITED]: makePin(
    VISITED,
    VISITED_MARKER_COLOR,
    'M9 16.2 4.8 12 3 13.8l6 6L22 6.8 20.2 5z'
  )
};
const shouldReplaceMarker = (a, b) =>
  a.latitude !== b.latitude ||
  a.longitude !== b.longitude ||
  a.type !== b.type ||
  a.label !== b.label;
const tooltipContent = marker =>
  makeIconTooltip(marker.iconSource, marker.label);
const markerOptions = marker => ({
  zIndexOffset: 1000,
  title: marker.label,
  keyboard: true
});

const labels = {
  [GOAL]: 'practice.goal',
  [VISITED]: 'entrance.visited',
  organization: 'Organization'
};

const PracticeOverlay = ({ items, layer }) => {
  const { formatMessage } = useIntl();
  const openLink = useOpenLink();
  const label = formatMessage({ id: labels[layer] });
  const isOrganization = layer === 'organization';
  const basePath = isOrganization ? '/ui/organizations' : '/ui/entrances';
  const points = useMemo(
    () =>
      items?.filter(hasPracticeCoordinates).map(item => ({
        ...item,
        iconSource: isOrganization
          ? getOrganizationIconSource(item.type)
          : entranceIcon,
        label: `${label} · ${item.name || item.id}`
      })),
    [items, label, isOrganization]
  );
  const onMarkerClick = useCallback(
    marker => openLink(`${basePath}/${marker.id}`),
    [openLink, basePath]
  );
  const update = useMarkers({
    icon: pins[layer],
    tooltipContent,
    onMarkerClick,
    markerOptions,
    shouldReplaceMarker
  });
  useEffect(() => {
    update(points);
  }, [points, update]);
  return null;
};

PracticeOverlay.propTypes = {
  items: PropTypes.arrayOf(PracticeEntrancePropTypes),
  layer: PropTypes.oneOf([GOAL, VISITED, 'organization']).isRequired
};
export default PracticeOverlay;
