import L from 'leaflet';
import { renderToString } from 'react-dom/server';
import { MAP_PIN_PATH } from '@/components/common/Maps/common/mapPin';
import { POINT_MARKER_COLOR } from '@/components/common/Maps/common/mapMarkerColors';
import {
  MAP_MARKER_OUTLINE_COLOR,
  MAP_MARKER_OUTLINE_WIDTH
} from '@/components/common/Maps/common/mapMarkerOutline';

export const PointMarkerIcon = () => (
  <svg
    data-testid="point-map-marker"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 20 28"
    width="20"
    height="28"
    aria-hidden="true">
    <path
      d={MAP_PIN_PATH}
      fill={POINT_MARKER_COLOR}
      stroke={MAP_MARKER_OUTLINE_COLOR}
      strokeWidth={MAP_MARKER_OUTLINE_WIDTH}
      vectorEffect="non-scaling-stroke"
    />
    <circle cx="10" cy="8" r="3" fill="#fff" />
  </svg>
);

export const PointMarker = L.divIcon({
  className: 'point-marker',
  html: renderToString(<PointMarkerIcon />),
  iconSize: [20, 28],
  iconAnchor: [10, 28],
  tooltipAnchor: [12, -20]
});

export const shouldReplacePointMarker = (previous, next) =>
  ['label', 'latitude', 'longitude', 'city', 'region', 'country'].some(
    field => previous[field] !== next[field]
  );
