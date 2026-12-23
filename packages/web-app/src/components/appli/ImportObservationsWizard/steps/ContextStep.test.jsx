import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import messages from '../../../../../public/lang/en.json';

import { initialLocation } from '../utils/location';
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
let mockUser;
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
  useUserProperties: () => mockUser,
  useCreatePerson: () => ({
    data: null,
    isPending: false,
    mutate: vi.fn()
  }),
  useLicenses: () => mockLicenses,
  useLanguages: () => mockLanguages,
  useDebounce: value => value,
  useEntrance: () => ({}),
  useCave: id => ({
    data: id ? { id, entrances: [{ id: 19, name: 'East opening' }] } : null
  }),
  usePointSuggestions: options => mockObservationPoints(options),
  usePoint: id => ({
    data: id
      ? { id, label: 'Live', association: null, underground: null }
      : null
  }),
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
    default: ({ onSelection, disabled, inputRef, helperText, error }) =>
      React.createElement(
        'div',
        { 'data-testid': 'cave-autocomplete-search' },
        React.createElement('input', {
          ref: inputRef,
          'aria-invalid': error,
          'aria-label': 'Cave'
        }),
        helperText,
        React.createElement(
          'button',
          {
            'data-testid': 'cave-select-button',
            type: 'button',
            disabled,
            onClick: () => onSelection({ type: 'network', id: 42 })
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
    ...initialLocation,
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

const renderComponent = (props = {}, stateOverrides = {}, locale = 'en') => {
  mockStoreState = buildState(stateOverrides);
  return render(
    <IntlProvider locale={locale} messages={messages}>
      <ContextStep onNext={vi.fn()} {...props} />
    </IntlProvider>
  );
};

beforeEach(() => {
  mockUser = { id: 1, nickname: 'testuser' };
  mockObservationPoints.mockReturnValue({
    data: { pages: [{ points: [], total: 0 }] }
  });
  mockDispatch.mockClear();
  mockDispatch.mockImplementation(() => Promise.resolve());
  mockLicenses = { data: null, isLoading: false };
});

describe('ContextStep', () => {
  it('initializes the exported language from the current interface', () => {
    renderComponent({}, { documentLanguage: null }, 'fr');
    expect(
      screen.getByRole('combobox', { name: /Language/ })
    ).toHaveTextContent('French');
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_DOCUMENT_LANGUAGE',
      documentLanguage: 'fra'
    });
  });

  it('preserves an explicit language when returning to the form or loading a profile', () => {
    renderComponent({}, { documentLanguage: 'eng' }, 'fr');
    expect(
      screen.getByRole('combobox', { name: /Language/ })
    ).toHaveTextContent('English');
    expect(mockDispatch).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SET_DOCUMENT_LANGUAGE' })
    );
  });

  it('allows the current user to be added again without losing restored authors', async () => {
    mockDispatch.mockImplementation(() =>
      Promise.resolve({ id: 42, nickname: 'Sam' })
    );
    renderComponent({}, { context: { authorIds: [42] } });
    await screen.findByText('Sam');
    fireEvent.click(
      screen.getByRole('button', { name: messages['documentForm.addMe'] })
    );
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: { authorIds: [42, 1] }
    });
    expect(
      screen.queryByText(messages['authorDuplicates.unknownAuthor'])
    ).toBeNull();
  });

  it('shows all missing fields at submission and focuses the search without accepting a typed label', async () => {
    mockUser = {};
    const onNext = vi.fn();
    renderComponent({ onNext });
    const input = screen.getByTestId('existing-point-search');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    fireEvent.change(input, { target: { value: 'Station' } });
    fireEvent.submit(screen.getByTestId('context-step'));
    expect(
      await screen.findByText('Select a point from the list.')
    ).toBeVisible();
    expect(screen.getByText('Select at least one author.')).toBeVisible();
    expect(screen.getByText('Select a license')).toBeVisible();
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(onNext).not.toHaveBeenCalled();
  });

  it('validates a cave on submission and proceeds after correction', async () => {
    const onNext = vi.fn();
    mockLicenses = { data: [{ id: 1, name: 'ODbL' }] };
    renderComponent(
      { onNext },
      { context: { locationMode: 'caveOnly', licenseId: 1 } }
    );
    const submit = () => fireEvent.submit(screen.getByTestId('context-step'));
    submit();
    const cave = screen.getByLabelText('Cave');
    await waitFor(() => expect(cave).toHaveFocus());
    expect(cave).toHaveAttribute('aria-invalid', 'true');
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('cave-select-button'));
    await waitFor(() => expect(cave).toHaveAttribute('aria-invalid', 'false'));
    submit();
    await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
  });

  it('requires a classification then a cave for an underground point', async () => {
    const onNext = vi.fn();
    mockLicenses = { data: [{ id: 1, name: 'ODbL' }] };
    renderComponent(
      { onNext },
      { context: { locationMode: 'newPoint', licenseId: 1 } }
    );
    const submit = () => fireEvent.submit(screen.getByTestId('context-step'));
    const name = screen.getByTestId('point-label').querySelector('input');
    submit();
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByRole('radiogroup', { name: /Point type/ })
    ).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(name, { target: { value: 'Station' } });
    submit();
    await waitFor(() =>
      expect(screen.getByDisplayValue('false')).toHaveFocus()
    );
    fireEvent.click(screen.getByDisplayValue('true'));
    submit();
    await waitFor(() => expect(screen.getByLabelText('Cave')).toHaveFocus());
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('cave-select-button'));
    submit();
    await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
  });

  it.each([
    [null, true],
    [{ type: 'network', id: 42 }, false]
  ])(
    'checks the live point against the cave filter %s before advancing',
    async (association, valid) => {
      const onNext = vi.fn();
      mockLicenses = { data: [{ id: 1, name: 'ODbL' }] };
      renderComponent(
        { onNext },
        { context: { pointId: 8, association, licenseId: 1 } }
      );
      fireEvent.submit(screen.getByTestId('context-step'));
      if (valid) await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
      else {
        await waitFor(() =>
          expect(screen.getByTestId('change-point')).toHaveFocus()
        );
        expect(onNext).not.toHaveBeenCalled();
      }
    }
  );

  it('restricts a locked single entrance and ignores stale suggestions of another type', () => {
    mockObservationPoints.mockReturnValue({
      data: {
        pages: [
          {
            points: [
              {
                id: 1,
                label: 'Other',
                association: { type: 'network', id: 19 }
              },
              {
                id: 2,
                label: 'Match',
                association: { type: 'entrance', id: 19 }
              }
            ]
          }
        ]
      }
    });
    const association = { type: 'entrance', id: 19 };
    renderComponent(
      { lockedTarget: association },
      { context: { association, newPoint: { association } } }
    );
    fireEvent.focus(screen.getByTestId('existing-point-search'));
    expect(mockObservationPoints).toHaveBeenLastCalledWith({
      enabled: true,
      query: '',
      entranceId: 19
    });
    expect(screen.getByRole('option', { name: /Match/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Other/ })).toBeNull();
  });
  it('only searches on demand and selects a detached homonym by ID', () => {
    mockObservationPoints.mockReturnValue({
      data: {
        pages: [
          {
            points: [
              {
                id: 7,
                label: 'Station',
                association: { type: 'network', id: 42 },
                underground: true
              },
              { id: 8, label: 'Station', association: null, underground: null }
            ],
            total: 2
          }
        ]
      }
    });
    renderComponent();
    expect(mockObservationPoints).toHaveBeenLastCalledWith(
      expect.objectContaining({ enabled: false })
    );
    expect(screen.queryByRole('listbox')).toBeNull();
    const input = screen.getByTestId('existing-point-search');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Stat' } });
    expect(mockObservationPoints).toHaveBeenLastCalledWith(
      expect.objectContaining({ enabled: true, query: 'Stat' })
    );
    expect(
      screen.getByRole('option', { name: /Station.*#7.*Underground.*Cave #42/ })
    ).toBeInTheDocument();
    expect(screen.getByText('#7')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('#42')).toHaveAttribute('dir', 'ltr');
    fireEvent.click(
      screen.getByRole('option', { name: /Station.*#8.*Unclassified/ })
    );
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: expect.objectContaining({ pointId: 8, selectedPoint: null })
    });
  });
  it('uses the named entrance ID and does not repeat an ID used as a fallback label', () => {
    mockObservationPoints.mockReturnValue({
      data: {
        pages: [
          {
            points: [
              {
                id: 8,
                label: '#8',
                association: { type: 'entrance', id: 19, name: 'East opening' },
                underground: true
              }
            ],
            total: 1
          }
        ]
      }
    });
    renderComponent();
    fireEvent.focus(screen.getByTestId('existing-point-search'));
    const option = screen.getByRole('option');
    expect(option).toHaveTextContent('East opening #19');
    expect(option).not.toHaveTextContent('#42');
    expect(screen.getAllByText('#8')).toHaveLength(1);
  });
  it('offers to create a named point for an empty search result without selecting by name', () => {
    renderComponent(
      {},
      { context: { association: { type: 'network', id: 42 } } }
    );
    const input = screen.getByTestId('existing-point-search');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'New station' } });
    fireEvent.click(
      screen.getByRole('option', { name: /Create point.*New station/ })
    );
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: {
        locationMode: 'newPoint',
        newPoint: expect.objectContaining({
          label: 'New station',
          underground: null,
          association: { type: 'network', id: 42 }
        })
      }
    });
  });
  it('distinguishes the required point type and keeps Markdown optional', () => {
    renderComponent({}, { context: { locationMode: 'newPoint' } });
    expect(
      screen.getByRole('radiogroup', { name: /Point type/ })
    ).toHaveAttribute('aria-required', 'true');
    expect(screen.getByTestId('toggle-point-description')).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    fireEvent.click(screen.getByDisplayValue('false'));
    expect(screen.getByTestId('coordinate-form-section')).toBeInTheDocument();
  });
  it('uses the live details of an unclassified point and clears them before searching again', () => {
    renderComponent({}, { context: { pointId: 8 } });
    expect(screen.queryByTestId('existing-point-search')).toBeNull();
    const openPoint = screen.getByRole('link', { name: 'Open point' });
    expect(openPoint).toHaveAttribute('href', '/ui/points/8');
    expect(openPoint).toHaveAttribute('target', '_blank');
    expect(screen.getByTestId('change-point')).toHaveTextContent(
      'Change point'
    );
    expect(screen.getByText('#8')).toHaveAttribute('dir', 'ltr');
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: { selectedPoint: { id: 8, label: 'Live', association: null } }
    });
    fireEvent.click(screen.getByTestId('change-point'));
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: expect.objectContaining({ pointId: null, selectedPoint: null })
    });
  });
  it('rejects a point outside the profile cave', () => {
    renderComponent(
      {},
      { context: { pointId: 8, association: { type: 'network', id: 42 } } }
    );
    expect(screen.getByRole('alert')).toHaveTextContent('#8');
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: expect.objectContaining({ selectedPoint: null })
    });
  });
  it('locks the cave for all three choices', () => {
    renderComponent({ lockedTarget: { type: 'network', id: 42 } });
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: expect.objectContaining({
        association: { type: 'network', id: 42 },
        newPoint: expect.objectContaining({
          association: { type: 'network', id: 42 }
        })
      })
    });
  });
  it('selects a cave without a point', () => {
    renderComponent({}, { context: { locationMode: 'caveOnly' } });
    expect(screen.queryByTestId('existing-point-search')).toBeNull();
    fireEvent.click(screen.getByTestId('cave-select-button'));
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: { association: { type: 'network', id: 42 } }
    });
  });
  it('preserves both drafts while switching modes', () => {
    renderComponent();
    fireEvent.click(screen.getByDisplayValue('newPoint'));
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_CONTEXT',
      context: { locationMode: 'newPoint' }
    });
  });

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
          <ContextStep onNext={vi.fn()} />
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
          <ContextStep onNext={vi.fn()} />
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
});
