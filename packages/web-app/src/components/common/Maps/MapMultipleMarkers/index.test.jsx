import { act, render } from '@testing-library/react';
import L from 'leaflet';
import { makeIconTooltip } from '../common/Markers/tooltipHelpers';
import MapMultipleMarkers from '.';

const state = vi.hoisted(() => ({ map: null }));
vi.mock('react-leaflet', () => ({ useMap: () => state.map }));
vi.mock('../common/MapContainer', () => ({
  default: ({ children }) => children
}));
vi.mock('../common/MeasureControl', () => ({ default: () => null }));
vi.mock('../common/Waypoint/WaypointControl', () => ({ default: () => null }));
vi.mock('../common/Markers/useRenderPopup', () => ({
  default: () => () => ''
}));

const NAME_WITH_MARKUP = '<img src="x"><b>Gouffre</b> & "co"';
const entrance = {
  id: 7,
  name: NAME_WITH_MARKUP,
  latitude: 45,
  longitude: 6
};

let element;
beforeEach(() => {
  element = document.createElement('div');
  document.body.appendChild(element);
  state.map = L.map(element).setView([45, 6], 13);
});
afterEach(() => {
  state.map.remove();
  element.remove();
});

const markers = () => {
  const found = [];
  state.map.eachLayer(layer => {
    if (layer instanceof L.Marker) found.push(layer);
  });
  return found;
};

const hoverFirstMarker = () => {
  act(() =>
    markers()[0]
      .getElement()
      .dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  );
  return element.querySelector('.leaflet-tooltip');
};

it('shows the entrance name as text in the default marker tooltip', () => {
  render(<MapMultipleMarkers positions={[entrance]} />);
  const tooltip = hoverFirstMarker();
  expect(tooltip.textContent).toBe(NAME_WITH_MARKUP);
  expect(tooltip.querySelector('img, b')).toBeNull();
});

it('keeps icon tooltips and their markers across equal position updates', () => {
  const tooltipContent = position =>
    makeIconTooltip('/icons/point.svg', position.name);
  const { rerender } = render(
    <MapMultipleMarkers
      positions={[entrance]}
      tooltipContent={tooltipContent}
    />
  );
  const [before] = markers();
  rerender(
    <MapMultipleMarkers
      positions={[{ ...entrance }]}
      tooltipContent={tooltipContent}
    />
  );
  expect(markers()).toEqual([before]);
  const tooltip = hoverFirstMarker();
  expect(tooltip.querySelector('img')).toHaveAttribute(
    'src',
    '/icons/point.svg'
  );
  expect(tooltip.textContent).toBe(NAME_WITH_MARKUP);
  expect(tooltip.querySelector('b')).toBeNull();
});

it('opens no tooltip for an entrance without a name', () => {
  render(<MapMultipleMarkers positions={[{ ...entrance, name: null }]} />);
  expect(markers()[0].getTooltip()).toBeUndefined();
  expect(hoverFirstMarker()).toBeNull();
});
