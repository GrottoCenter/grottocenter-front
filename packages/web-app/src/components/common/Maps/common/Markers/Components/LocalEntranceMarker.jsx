import { divIcon } from 'leaflet';
import PropTypes from 'prop-types';
import { renderToString } from 'react-dom/server';
import entranceSymbol from '@/assets/icons/entrance-symbol.svg';
import { MAP_PIN_PATH } from '@/components/common/Maps/common/mapPin';
import {
  MAP_MARKER_OUTLINE_COLOR,
  MAP_MARKER_OUTLINE_WIDTH
} from '@/components/common/Maps/common/mapMarkerOutline';

const entranceBrown = '#5d4037';
const pinSize = [24, 36];
const discSize = [22, 22];

export const LocalEntranceMarkerIcon = ({ variant = 'pin' }) => {
  const isDisc = variant === 'disc';
  const [width, height] = isDisc ? discSize : pinSize;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={isDisc ? '0 0 22 22' : '0 -1 20 30'}
      aria-hidden="true"
      data-testid={`entrance-${variant}-marker`}>
      <g
        fill={entranceBrown}
        stroke={MAP_MARKER_OUTLINE_COLOR}
        strokeWidth={MAP_MARKER_OUTLINE_WIDTH}>
        {isDisc ? (
          <circle cx="11" cy="11" r="10" vectorEffect="non-scaling-stroke" />
        ) : (
          <path d={MAP_PIN_PATH} vectorEffect="non-scaling-stroke" />
        )}
      </g>
      <image
        href={entranceSymbol}
        x={isDisc ? 4.5 : 4.25}
        y={isDisc ? 4.5 : 2}
        width={isDisc ? 13 : 11.5}
        height={isDisc ? 13 : 11.5}
      />
    </svg>
  );
};

LocalEntranceMarkerIcon.propTypes = {
  variant: PropTypes.oneOf(['pin', 'disc'])
};

export const EntrancePinMarker = divIcon({
  className: '',
  html: renderToString(<LocalEntranceMarkerIcon />),
  iconSize: pinSize,
  iconAnchor: [12, 36],
  tooltipAnchor: [0, -31]
});

export const EntranceDiscMarker = divIcon({
  className: '',
  html: renderToString(<LocalEntranceMarkerIcon variant="disc" />),
  iconSize: discSize,
  iconAnchor: [11, 11],
  tooltipAnchor: [0, -12]
});
