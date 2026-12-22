import { divIcon } from 'leaflet';
import { renderToStaticMarkup } from 'react-dom/server';
import PermMediaOutlined from '@mui/icons-material/PermMediaOutlined';
import { PointMarker } from './common/Markers/Components/PointMarker';
import { POINT_MARKER_COLOR } from './common/mapMarkerColors';
import {
  MAP_MARKER_OUTLINE_COLOR,
  MAP_MARKER_OUTLINE_WIDTH
} from './common/mapMarkerOutline';

const icons = new Map();
const HEIGHT = 30;

export const getDrawingPointIcon = count => {
  if (!count) return PointMarker;

  // Share the static Leaflet markup across points and selection changes.
  const label = count > 99 ? '99+' : String(count);
  if (icons.has(label)) return icons.get(label);

  const width = 36 + (label.length - 1) * 7;
  const center = width / 2;
  const icon = divIcon({
    className: 'point-marker',
    iconSize: [width, HEIGHT],
    iconAnchor: [center, HEIGHT],
    html: renderToStaticMarkup(
      <svg
        data-testid="point-map-marker"
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width={width}
        height={HEIGHT}
        aria-hidden="true">
        <path
          d={`M${center} ${HEIGHT}l-4.5-7H12a11 11 0 0 1 0-22H${width - 12}a11 11 0 0 1 0 22H${center + 4.5}Z`}
          fill={POINT_MARKER_COLOR}
          stroke={MAP_MARKER_OUTLINE_COLOR}
          strokeWidth={MAP_MARKER_OUTLINE_WIDTH}
          strokeLinejoin="round"
        />
        <PermMediaOutlined
          x={6}
          y={6}
          width={12}
          height={12}
          htmlColor="white"
          fill="white"
        />
        <text
          x={center + 6}
          y={16.5}
          fill="white"
          fontSize={13}
          fontFamily="Arial, sans-serif"
          fontWeight="bold"
          textAnchor="middle">
          {label}
        </text>
      </svg>
    )
  });
  icons.set(label, icon);
  return icon;
};
