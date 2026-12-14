import * as L from 'leaflet';
import { USER_PLACED_MARKER_COLOR } from '../mapMarkerColors';
import {
  MAP_MARKER_OUTLINE_COLOR,
  MAP_MARKER_OUTLINE_WIDTH
} from '../mapMarkerOutline';

const personalMarkerIcon = L.divIcon({
  className: 'personal-marker',
  html: `
    <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"
         viewBox="0 0 36 44" aria-hidden="true" data-testid="personal-marker-icon"
         style="filter: drop-shadow(0 1px 2px rgba(0,0,0,0.45))">
      <path d="M18 28v14" stroke="${MAP_MARKER_OUTLINE_COLOR}" stroke-width="3"/>
      <path d="M12 3h12v5l-2 3v8l6 6v3H8v-3l6-6v-8l-2-3z"
            fill="${USER_PLACED_MARKER_COLOR}" stroke="${MAP_MARKER_OUTLINE_COLOR}"
            stroke-width="${MAP_MARKER_OUTLINE_WIDTH}"
            stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      <path d="M15 6h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  iconSize: [44, 44],
  iconAnchor: [22, 42]
});

export default personalMarkerIcon;
