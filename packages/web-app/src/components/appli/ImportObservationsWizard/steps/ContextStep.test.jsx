import { render, screen, fireEvent } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import ContextStep from './ContextStep';

// ---- Redux mock ----
const mockDispatch = vi.fn(() => Promise.resolve());
let mockStoreState = {};

vi.mock('react-redux', async () => ({
  ...(await vi.importActual('react-redux')),
  useDispatch: () => mockDispatch,
  useSelector: selector => selector(mockStoreState)
}));

// Licenses and the language list now come from React Query, not the store —
// the tests drive the hooks instead of seeding `licenses` / `language` slices.
let mockLicenses = { data: null, isLoading: false };
const mockObservationPoints = vi.fn();
const mockLanguages = {
  data: [
    { id: 'eng', refName: 'English' },
    { id: 'fra', refName: 'French' }
  ],
  isSuccess: true
};

// ---- useUserProperties mock ----
vi.mock('../../../../hooks', () => ({
  useUserProperties: () => ({ id: 1, nickname: 'testuser' }),
  useCreatePerson: () => ({
    data: null,
    isPending: false,
    mutate: vi.fn()
  }),
  useLicenses: () => mockLicenses,
  useLanguages: () => mockLanguages,
  useDebounce: value => value,
  useObservationPoints: options => mockObservationPoints(options),
  usePoint: () => ({}),
  useEntitySearch: () => ({
    inputValue: '',
    setInputValue: vi.fn(),
    results: [],
    isLoading: false,
    hasError: false
  })
}));

// ---- CaveAutoCompleteSearch mock ----
vi.mock('../../../common/AutoCompleteSearch/CaveAutoCompleteSearch', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: ({ onSelection, disabled }) =>
      React.createElement(
        'div',
        { 'data-testid': 'cave-autocomplete-search' },
        React.createElement(
          'button',
          {
            'data-testid': 'cave-select-button',
            type: 'button',
            disabled,
            onClick: () => onSelection({ id: 42, name: 'Test Cave' })
          },
          'Select cave'
        )
      )
  };
});

// ---- Import wizard action mock ----
vi.mock('../../../../actions/Observations/importWizard', () => ({
  SET_CONTEXT: 'SET_CONTEXT',
  SET_DOCUMENT_LANGUAGE: 'SET_DOCUMENT_LANGUAGE',
  SET_SAMPLING_INTERVAL: 'SET_SAMPLING_INTERVAL',
  fetchCaveById: vi.fn(() => () => Promise.resolve(undefined)),
  fetchCaverById: vi.fn(() => () => Promise.resolve(undefined))
}));

// ---- Entity helper mock ----
vi.mock('../../../../helpers/Entity', () => {
  const React = require('react');
  return {
    entityOptionForSelector: vi.fn((props, option) =>
      React.createElement('li', props, option.nickname || option.name || '')
    )
  };
});

// ---- CoordinateFormSection mock ----
vi.mock('../../EntitiesForm/utils/CoordinateFormSection', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: () =>
      React.createElement('div', { 'data-testid': 'coordinate-form-section' })
  };
});

// ---- i18n messages used by ContextStep ----
const messages = {
  'ImportObservationsWizard.ContextStep.existingPoint':
    'Select an existing point',
  'No results': 'No results',
  'ImportObservationsWizard.ContextStep.caveLabel': 'Cave',
  'ImportObservationsWizard.ContextStep.caveId': 'Cave ID',
  'ImportObservationsWizard.ContextStep.caveIdHelper':
    'Enter the numeric ID of the cave',
  'ImportObservationsWizard.ContextStep.clearCave': 'Clear cave selection',
  'ImportObservationsWizard.ContextStep.locationModeLabel':
    'Location data available',
  'ImportObservationsWizard.ContextStep.locationMode.pointAndCave':
    'Point and cave',
  'ImportObservationsWizard.ContextStep.locationMode.pointOnly': 'Point only',
  'ImportObservationsWizard.ContextStep.locationMode.caveOnly': 'Cave only',
  'ImportObservationsWizard.ContextStep.unknownCoordinates':
    'Unknown coordinates',
  'ImportObservationsWizard.ContextStep.pointLabel': 'Point label',
  'ImportObservationsWizard.ContextStep.pointLabelPlaceholder':
    'e.g. Main gallery - sensor A',
  'ImportObservationsWizard.ContextStep.authorsLabel': 'Authors',
  'ImportObservationsWizard.ContextStep.authorsNoOptions':
    'No caver matches your search (type at least 3 characters)',
  'Type at least {nbOfChars} character(s)':
    'Type at least {nbOfChars} character(s)',
  'Choose one or more authors among those already registered. If the author you are looking for does not exist in Grottocenter, it is possible to add him/her using the + button on the right.':
    'Choose one or more authors among those already registered. If the author you are looking for does not exist in Grottocenter, it is possible to add him/her using the + button on the right.',
  'new entity': 'new entity',
  Surname: 'Surname',
  'Caver.Name': 'Name',
  create: 'Create',
  'ImportObservationsWizard.ContextStep.licenseLabel': 'License',
  'ImportObservationsWizard.ContextStep.loadingLicenses': 'Loading licenses…',
  'ImportObservationsWizard.ContextStep.samplingIntervalLabel':
    'Sampling interval (seconds)',
  'ImportObservationsWizard.ContextStep.samplingIntervalHelper':
    'Auto-detected from data (seconds); you may adjust it',
  'ImportObservationsWizard.ContextStep.optionalFieldsTitle': 'Optional fields',
  'ImportObservationsWizard.ContextStep.observationName': 'Observation name',
  'ImportObservationsWizard.ContextStep.observationNamePlaceholder':
    'e.g. Summer 2024 monitoring',
  'ImportObservationsWizard.ContextStep.documentTitle': 'Document title',
  'ImportObservationsWizard.ContextStep.latitude': 'Latitude',
  'ImportObservationsWizard.ContextStep.longitude': 'Longitude',
  'ImportObservationsWizard.ContextStep.dataQuality': 'Data quality',
  'ImportObservationsWizard.ContextStep.dataQuality.raw': 'Raw',
  'ImportObservationsWizard.ContextStep.dataQuality.validated': 'Validated',
  Language: 'Language',
  'Select a language': 'Select a language',
  'Loading...': 'Loading...',
  English: 'English',
  French: 'French'
};

// ---- Default Redux state ----
const defaultImportWizardState = {
  encoding: 'UTF-8',
  headerRow: 0,
  skipLastRows: 0,
  numberLocale: 'en',
  confirmedDevice: null,
  deviceSearchResults: [],
  sensorConfigs: [],
  sensorConfigsLoading: false,
  sensorConfigsError: null,
  columnMappings: [],
  validationResult: null,
  samplingIntervalSeconds: null,
  context: {
    locationMode: 'pointAndCave',
    unknownCoordinates: true,
    caveId: null,
    caveIdLocked: false,
    pointLabel: '',
    authorIds: [],
    licenseId: null,
    latitude: null,
    longitude: null,
    observationName: null,
    documentTitle: null,
    dataQuality: 'raw'
  },
  submission: { status: 'IDLE', error: null, documentId: null },
  documentLanguage: 'eng'
};

const buildState = (overrides = {}) => ({
  importWizard: {
    ...defaultImportWizardState,
    ...overrides,
    context: {
      ...defaultImportWizardState.context,
      ...(overrides.context || {})
    }
  },
  login: {
    authorizationHeader: { Authorization: 'Bearer fake-token' },
    authTokenDecoded: { id: 1, groups: ['User'], nickname: 'testuser' }
  },
  createPerson: {
    isLoading: false,
    caver: null,
    error: null
  }
});

const renderComponent = (props = {}, stateOverrides = {}) => {
  mockStoreState = buildState(stateOverrides);
  return render(
    <IntlProvider locale="en" messages={messages}>
      <ContextStep {...props} />
    </IntlProvider>
  );
};

beforeEach(() => {
  mockDispatch.mockClear();
  mockDispatch.mockImplementation(() => Promise.resolve());
  mockLicenses = { data: null, isLoading: false };
});

describe('ContextStep', () => {
  it('selects a point in the current cave without editing its coordinates', () => {
    mockObservationPoints.mockReturnValue({
      data: [{ id: 8, label: 'Station', caveId: 42 }]
    });
    renderComponent({}, { context: { caveId: 42, isExistingPoint: true } });
    expect(screen.queryByTestId('point-label-field')).toBeNull();
    expect(screen.queryByTestId('coordinate-form-section')).toBeNull();
    fireEvent.focus(screen.getByTestId('existing-point-search'));
    fireEvent.change(screen.getByTestId('existing-point-search'), {
      target: { value: 'Stat' }
    });
    expect(mockObservationPoints).toHaveBeenLastCalledWith({
      query: 'Stat',
      caveId: 42,
      enabled: true
    });
    fireEvent.click(screen.getByRole('option', { name: 'Station (#8)' }));
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: {
        pointId: 8,
        pointLabel: 'Station',
        latitude: null,
        longitude: null
      }
    });
  });

  it('clears a selected point when switching to points without a cave', () => {
    mockObservationPoints.mockReturnValue({ data: [] });
    renderComponent(
      {},
      {
        context: {
          caveId: 42,
          isExistingPoint: true,
          pointId: 8,
          pointLabel: 'Station'
        }
      }
    );
    fireEvent.click(screen.getByLabelText('Point only'));
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: expect.objectContaining({
        caveId: null,
        pointId: null,
        pointLabel: ''
      })
    });
  });

  // Requirements: 11.1
  describe('cave selection', () => {
    it('should render the cave autocomplete search', () => {
      renderComponent({ caveIdLocked: false });

      expect(
        screen.getByTestId('cave-autocomplete-search')
      ).toBeInTheDocument();
    });

    it('should disable the cave search when caveIdLocked is true', () => {
      renderComponent({ caveIdLocked: true, initialCaveId: 42 });

      const selectButton = screen.getByTestId('cave-select-button');
      expect(selectButton).toBeDisabled();
    });

    it('should dispatch SET_CONTEXT with caveId when a cave is selected', () => {
      renderComponent({ caveIdLocked: false });

      fireEvent.click(screen.getByTestId('cave-select-button'));

      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'SET_CONTEXT',
        context: { caveId: 42 }
      });
    });
  });

  // Requirements: 11.4
  describe('license dropdown', () => {
    const licensesWithCC = [
      { id: 1, name: 'ODbL' },
      { id: 2, name: 'ODC-BY' },
      { id: 3, name: 'Licence Ouverte' },
      { id: 4, name: 'CC BY-SA' },
      { id: 5, name: 'CC BY' },
      { id: 6, name: 'CC BY-NC' }
    ];

    it('should not display Creative Commons licenses in the license dropdown', () => {
      mockStoreState = buildState();
      mockLicenses = { data: licensesWithCC, isLoading: false };

      render(
        <IntlProvider locale="en" messages={messages}>
          <ContextStep />
        </IntlProvider>
      );

      const licenseSelect = screen.getByTestId('license-select');
      expect(licenseSelect).toBeInTheDocument();

      // Open the dropdown
      fireEvent.mouseDown(
        licenseSelect.querySelector('[role="combobox"]') || licenseSelect
      );

      // Verify allowed licenses are present (the option also renders the
      // license description via LicenseTag, so match on the name portion)
      expect(screen.getByRole('option', { name: /ODbL/ })).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: /ODC-BY/ })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: /Licence Ouverte/ })
      ).toBeInTheDocument();

      // Verify Creative Commons licenses are NOT present
      expect(
        screen.queryByRole('option', { name: /CC BY-SA/ })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('option', { name: /CC BY/ })
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('option', { name: /CC BY-NC/ })
      ).not.toBeInTheDocument();
    });

    it('should only show the 3 allowed licenses (ODbL, ODC-BY, Licence Ouverte)', () => {
      mockStoreState = buildState();
      mockLicenses = { data: licensesWithCC, isLoading: false };

      render(
        <IntlProvider locale="en" messages={messages}>
          <ContextStep />
        </IntlProvider>
      );

      // Open the dropdown
      const licenseSelect = screen.getByTestId('license-select');
      fireEvent.mouseDown(
        licenseSelect.querySelector('[role="combobox"]') || licenseSelect
      );

      const options = screen.getAllByRole('option');
      expect(options).toHaveLength(3);
    });
  });

  // Requirements: 11.7
  describe('pointLabel field', () => {
    it('should render the point-label field', () => {
      renderComponent();

      const pointLabelField = screen.getByTestId('point-label-field');
      expect(pointLabelField).toBeInTheDocument();
    });

    it('should show an empty point-label field when context.pointLabel is empty', () => {
      renderComponent(
        {},
        { context: { ...defaultImportWizardState.context, pointLabel: '' } }
      );

      const pointLabelField = screen.getByTestId('point-label-field');
      const input = pointLabelField.querySelector('input');
      expect(input.value).toBe('');
    });

    it('should dispatch SET_CONTEXT when pointLabel changes', () => {
      renderComponent(
        {},
        { context: { ...defaultImportWizardState.context, pointLabel: '' } }
      );

      const pointLabelField = screen.getByTestId('point-label-field');
      const input = pointLabelField.querySelector('input');

      fireEvent.change(input, { target: { value: 'Salle du Chaos' } });

      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SET_CONTEXT',
          context: expect.objectContaining({ pointLabel: 'Salle du Chaos' })
        })
      );
    });

    it('should display the placeholder text', () => {
      renderComponent();

      const pointLabelField = screen.getByTestId('point-label-field');
      const input = pointLabelField.querySelector('input');
      expect(input).toHaveAttribute(
        'placeholder',
        'e.g. Main gallery - sensor A'
      );
    });
  });

  describe('location mode radio group', () => {
    it('should render the location mode radio group', () => {
      renderComponent();

      expect(screen.getByTestId('location-mode-radio')).toBeInTheDocument();
      expect(screen.getByLabelText('Point and cave')).toBeInTheDocument();
      expect(screen.getByLabelText('Point only')).toBeInTheDocument();
      expect(screen.getByLabelText('Cave only')).toBeInTheDocument();
    });

    it('should default to pointAndCave mode showing both sections', () => {
      renderComponent();

      expect(screen.getByTestId('point-label-field')).toBeInTheDocument();
      expect(
        screen.getByTestId('cave-autocomplete-search')
      ).toBeInTheDocument();
    });

    it('should hide cave section when pointOnly is selected', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointOnly'
          }
        }
      );

      expect(screen.getByTestId('point-label-field')).toBeInTheDocument();
      expect(
        screen.queryByTestId('cave-autocomplete-search')
      ).not.toBeInTheDocument();
    });

    it('should hide point section when caveOnly is selected', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'caveOnly'
          }
        }
      );

      expect(screen.queryByTestId('point-label-field')).not.toBeInTheDocument();
      expect(
        screen.getByTestId('cave-autocomplete-search')
      ).toBeInTheDocument();
    });

    it('should dispatch SET_CONTEXT clearing point fields when switching to caveOnly', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointAndCave',
            pointLabel: 'Some point'
          }
        }
      );

      const caveOnlyRadio = screen.getByLabelText('Cave only');
      fireEvent.click(caveOnlyRadio);

      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SET_CONTEXT',
          context: expect.objectContaining({
            locationMode: 'caveOnly',
            pointLabel: '',
            latitude: null,
            longitude: null,
            unknownCoordinates: false
          })
        })
      );
    });

    it('should dispatch SET_CONTEXT clearing caveId when switching to pointOnly', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointAndCave',
            caveId: 42
          }
        }
      );

      const pointOnlyRadio = screen.getByLabelText('Point only');
      fireEvent.click(pointOnlyRadio);

      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SET_CONTEXT',
          context: expect.objectContaining({
            locationMode: 'pointOnly',
            unknownCoordinates: false,
            caveId: null
          })
        })
      );
    });

    it('should disable pointOnly radio when caveIdLocked is true', () => {
      renderComponent({ caveIdLocked: true, initialCaveId: 42 });

      const pointOnlyRadio = screen.getByLabelText('Point only');
      expect(pointOnlyRadio.closest('label')).toHaveClass('Mui-disabled');
    });

    it('should dispatch SET_CONTEXT with unknownCoordinates true when switching to pointAndCave', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointOnly',
            unknownCoordinates: false,
            latitude: 45.5,
            longitude: 6.2
          }
        }
      );

      const pointAndCaveRadio = screen.getByLabelText('Point and cave');
      fireEvent.click(pointAndCaveRadio);

      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SET_CONTEXT',
          context: expect.objectContaining({
            locationMode: 'pointAndCave',
            unknownCoordinates: true,
            latitude: null,
            longitude: null
          })
        })
      );
    });
  });

  describe('unknown coordinates checkbox', () => {
    it('should render the unknown coordinates checkbox when locationMode is pointAndCave', () => {
      renderComponent();

      expect(
        screen.getByTestId('unknown-coordinates-checkbox')
      ).toBeInTheDocument();
    });

    it('should not render the checkbox when locationMode is caveOnly', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'caveOnly'
          }
        }
      );

      expect(
        screen.queryByTestId('unknown-coordinates-checkbox')
      ).not.toBeInTheDocument();
    });

    it('should not render the checkbox when locationMode is pointOnly', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointOnly',
            unknownCoordinates: false
          }
        }
      );

      expect(
        screen.queryByTestId('unknown-coordinates-checkbox')
      ).not.toBeInTheDocument();
    });

    it('should hide coordinate form section when unknownCoordinates is checked', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            unknownCoordinates: true
          }
        }
      );

      expect(
        screen.queryByTestId('coordinate-form-section')
      ).not.toBeInTheDocument();
    });

    it('should show coordinate form section when unknownCoordinates is unchecked', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            unknownCoordinates: false
          }
        }
      );

      expect(screen.getByTestId('coordinate-form-section')).toBeInTheDocument();
    });

    it('should always show coordinate form section in pointOnly mode', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointOnly',
            unknownCoordinates: false
          }
        }
      );

      expect(screen.getByTestId('coordinate-form-section')).toBeInTheDocument();
    });

    it('should show coordinate form section in pointOnly mode even when unknownCoordinates is true (profile import)', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            locationMode: 'pointOnly',
            unknownCoordinates: true
          }
        }
      );

      expect(screen.getByTestId('coordinate-form-section')).toBeInTheDocument();
    });

    it('should dispatch SET_CONTEXT clearing coordinates when checked', () => {
      renderComponent(
        {},
        {
          context: {
            ...defaultImportWizardState.context,
            unknownCoordinates: false,
            latitude: 45.5,
            longitude: 6.2
          }
        }
      );

      const checkbox = screen.getByTestId('unknown-coordinates-checkbox');
      fireEvent.click(checkbox);

      expect(mockDispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'SET_CONTEXT',
          context: expect.objectContaining({
            unknownCoordinates: true,
            latitude: null,
            longitude: null
          })
        })
      );
    });
  });
});
