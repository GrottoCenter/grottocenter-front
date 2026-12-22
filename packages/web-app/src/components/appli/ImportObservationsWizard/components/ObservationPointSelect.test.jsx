import { render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { useForm } from 'react-hook-form';
import messages from '../../../../../public/lang/en.json';
import ObservationPointSelect from './ObservationPointSelect';

const point = {
  id: 8,
  label: '<b>Source</b> & co',
  caveId: null,
  underground: false,
  latitude: 45,
  longitude: 6
};

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector =>
    selector({
      importWizard: {
        context: {
          pointId: 8,
          pointCaveId: null,
          legacyLabel: '',
          newPoint: {}
        }
      }
    })
}));

vi.mock('@/hooks', () => ({
  useCave: () => ({}),
  useDebounce: value => value,
  usePointSuggestions: () => ({}),
  usePoint: () => ({ data: point })
}));

// Renders the tooltip of the first position as Leaflet would.
vi.mock('@/components/common/Maps/MapMultipleMarkers', async () => {
  const { toTooltipHtml } = await vi.importActual(
    '@/components/common/Maps/common/Markers/tooltipHelpers'
  );
  return {
    default: ({ positions, tooltipContent }) => (
      <div
        data-testid="point-map-tooltip"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          __html: toTooltipHtml(tooltipContent(positions[0]))
        }}
      />
    )
  };
});

const Wrapper = () => {
  const form = useForm();
  return <ObservationPointSelect form={form} />;
};

it('shows the label of a surface point as text in its map tooltip', () => {
  render(
    <IntlProvider locale="en" messages={messages}>
      <Wrapper />
    </IntlProvider>
  );
  const tooltip = screen.getByTestId('point-map-tooltip');
  expect(tooltip).toHaveTextContent('<b>Source</b> & co');
  expect(tooltip.querySelector('img')).toBeInTheDocument();
  expect(tooltip.querySelector('b')).toBeNull();
});
