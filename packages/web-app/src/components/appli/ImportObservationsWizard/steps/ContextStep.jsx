import { useEffect, useRef, useState } from 'react';
import { useForm, useController } from 'react-hook-form';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import {
  Box,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import LicenseTag from '@/components/common/LicenseTag';
import { pointFormValues } from '@/components/appli/EntitiesForm/Point/pointValues';
import AuthorsSelect from '@/components/appli/AuthorsSelect';
import { localeToLanguageId } from '@/utils/languageMapping';
import { DEFAULT_LANGUAGE } from '@/conf/config';
import ObservationLocation from '../components/ObservationLocation';

import {
  SET_CONTEXT,
  SET_DOCUMENT_LANGUAGE,
  SET_SAMPLING_INTERVAL,
  fetchCaverById
} from '../../../../actions/Observations/importWizard';
import { useUserProperties, useLicenses } from '../../../../hooks';
import LanguageSelect from '../../../common/LanguageSelect';

// ===== Constants =====

// Only ODBL (id:1), ODC-BY (id:2), Licence Ouverte (id:3) — no Creative Commons
const ALLOWED_LICENSE_NAMES = ['ODbL', 'ODC-BY', 'Licence Ouverte'];

const DATA_QUALITY_OPTIONS = ['raw', 'validated'];

const TEXT_FIELD_MAX_LENGTH = 200;

const sectionSx = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 2
};
const headingSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  pb: 1,
  borderBottom: 1,
  borderColor: 'divider'
};
const rowSx = {
  display: 'grid',
  gap: 1.5,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
  alignItems: 'start'
};

// Conditional location fields can mount after the observation fields.
const fieldOrder = [
  'pointId',
  'caveId',
  'label',
  'description',
  'underground',
  'cave',
  'latitude',
  'longitude',
  'authorIds',
  'licenseId'
];

const ContextStep = ({ initialCaveId, caveIdLocked, onNext }) => {
  const { formatMessage, locale } = useIntl();
  const dispatch = useDispatch();

  // Redux state
  const context = useSelector(state => state.importWizard.context);
  const documentLanguage = useSelector(
    state => state.importWizard.documentLanguage
  );
  const defaultLanguage = localeToLanguageId(locale) ?? DEFAULT_LANGUAGE.id;
  // Resolve a missing language once. A profile or a previous visit takes priority.
  useEffect(() => {
    if (!documentLanguage) {
      dispatch({
        type: SET_DOCUMENT_LANGUAGE,
        documentLanguage: defaultLanguage
      });
    }
  }, [defaultLanguage, dispatch, documentLanguage]);

  const samplingIntervalSeconds = useSelector(
    state => state.importWizard.samplingIntervalSeconds
  );

  const { data: allLicenses, isLoading: licensesLoading } = useLicenses();

  // Current user
  const currentUser = useUserProperties();

  const lockedCaveId = caveIdLocked && initialCaveId ? initialCaveId : null;
  const form = useForm({
    mode: 'onTouched',
    reValidateMode: 'onChange',
    shouldFocusError: false,
    defaultValues: {
      ...pointFormValues({
        ...context.newPoint,
        caveId: lockedCaveId ?? context.newPoint.caveId
      }),
      pointId: null,
      caveId: lockedCaveId ?? context.caveId,
      authorIds: context.authorIds,
      licenseId: context.licenseId ?? ''
    }
  });
  const { control, handleSubmit, setFocus, setValue } = form;
  const authorsControl = useController({
    control,
    name: 'authorIds',
    rules: {
      required: formatMessage({
        id: 'ImportObservationsWizard.ContextStep.authorsRequired'
      })
    }
  });
  const licenseControl = useController({
    control,
    name: 'licenseId',
    rules: { required: formatMessage({ id: 'Select a license' }) }
  });
  const focusFirstError = errors => {
    const first = fieldOrder.find(name => errors[name]);
    // Wait for collapsed sections and error messages to be rendered.
    if (first) requestAnimationFrame(() => setFocus(first));
  };

  // Local state for authors (synced with Redux context.authorIds)
  const [selectedAuthors, setSelectedAuthors] = useState([]);

  // Local state for samplingInterval (editable field)
  const [localSamplingInterval, setLocalSamplingInterval] = useState(
    samplingIntervalSeconds !== null ? String(samplingIntervalSeconds) : ''
  );

  // Track whether we pre-filled the authors once
  const hasPrefilledAuthorRef = useRef(context.authorIds.length > 0);

  // Pre-fill authors with authenticated user (once)
  useEffect(() => {
    if (hasPrefilledAuthorRef.current) return;
    if (!currentUser.id) return;
    hasPrefilledAuthorRef.current = true;
    const author = { id: currentUser.id, nickname: currentUser.nickname };
    setSelectedAuthors([author]);
    setValue('authorIds', [author.id], {
      shouldValidate: true,
      shouldDirty: false,
      shouldTouch: false
    });
    dispatch({ type: SET_CONTEXT, context: { authorIds: [currentUser.id] } });
  }, [currentUser.id, currentUser.nickname, dispatch, setValue]);

  // Sync samplingIntervalSeconds from Redux to local state when it changes externally
  useEffect(() => {
    if (samplingIntervalSeconds !== null && localSamplingInterval === '') {
      setLocalSamplingInterval(String(samplingIntervalSeconds));
    }
    // Excluding localSamplingInterval — we only sync when the Redux value
    // changes externally (auto-detected), not when the user types.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samplingIntervalSeconds]);

  // Restore authors from context.authorIds when selectedAuthors is empty (e.g. from profile import)
  useEffect(() => {
    if (
      !context.authorIds ||
      context.authorIds.length === 0 ||
      selectedAuthors.length > 0
    )
      return undefined;

    // Ignore stale responses if the user changes authors during restoration.
    let cancelled = false;

    Promise.all(context.authorIds.map(id => dispatch(fetchCaverById(id)))).then(
      results => {
        if (cancelled) return;
        const authors = results.map((data, index) => {
          const id = context.authorIds[index];
          return data ?? { id, nickname: `#${id}` };
        });
        setSelectedAuthors(authors);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [context.authorIds, dispatch, selectedAuthors.length]);

  // Filtered licenses (no Creative Commons)
  const allowedLicenses = allLicenses
    ? allLicenses.filter(l => ALLOWED_LICENSE_NAMES.includes(l.name))
    : [];

  // ===== Handlers =====

  const handleFieldChange = (field, value) => {
    dispatch({ type: SET_CONTEXT, context: { [field]: value } });
  };

  const handleObservationNameChange = e => {
    const value = e.target.value || null;
    // Document title mirrors observation name
    dispatch({
      type: SET_CONTEXT,
      context: { observationName: value, documentTitle: value }
    });
  };

  const handleLanguageChange = value => {
    dispatch({
      type: SET_DOCUMENT_LANGUAGE,
      documentLanguage: value
    });
  };

  const handleAuthorsChange = newAuthors => {
    setSelectedAuthors(newAuthors);
    const ids = newAuthors.map(a => a.id);
    authorsControl.field.onChange(ids);
    dispatch({
      type: SET_CONTEXT,
      context: { authorIds: ids }
    });
  };

  const handleSamplingIntervalChange = e => {
    const raw = e.target.value;
    setLocalSamplingInterval(raw);
    const parsed = parseInt(raw, 10);
    const newValue = raw === '' || Number.isNaN(parsed) ? null : parsed;
    dispatch({
      type: SET_SAMPLING_INTERVAL,
      samplingIntervalSeconds: newValue
    });
  };

  // ===== Render =====

  return (
    <Box
      component="form"
      id="observation-context"
      noValidate
      onSubmit={handleSubmit(() => onNext(), focusFirstError)}
      data-testid="context-step"
      sx={{
        display: 'grid',
        gap: 4,
        alignItems: 'start',
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 56rem)': {
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 1fr)',
          columnGap: 5
        }
      }}>
      <Box component="section" aria-labelledby="location-mode" sx={sectionSx}>
        <Typography
          id="location-mode"
          component="h2"
          variant="h3"
          sx={headingSx}>
          <PlaceOutlinedIcon color="primary" />
          {formatMessage({ id: 'Location' })}
        </Typography>
        <ObservationLocation
          form={form}
          initialCaveId={initialCaveId}
          caveIdLocked={caveIdLocked}
        />
      </Box>
      <Box
        component="section"
        aria-labelledby="observation-heading"
        sx={sectionSx}>
        <Typography
          id="observation-heading"
          component="h2"
          variant="h3"
          sx={headingSx}>
          <ScienceOutlinedIcon color="primary" />
          {formatMessage({ id: 'Observation' })}
        </Typography>
        <Box
          sx={{
            ...rowSx,
            '@container (min-width: 29rem)': {
              gridTemplateColumns: 'minmax(0, 1fr) minmax(9rem, 34%)'
            }
          }}>
          <TextField
            variant="filled"
            label={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.observationName'
            })}
            placeholder={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.observationNamePlaceholder'
            })}
            value={context.observationName || ''}
            onChange={handleObservationNameChange}
            fullWidth
            slotProps={{ htmlInput: { maxLength: TEXT_FIELD_MAX_LENGTH } }}
            data-testid="observation-name-field"
          />
          <Box sx={{ minWidth: 0 }}>
            <LanguageSelect
              variant="filled"
              value={documentLanguage || defaultLanguage}
              onChange={handleLanguageChange}
              required
            />
          </Box>
        </Box>
        <AuthorsSelect
          testId="observation-authors"
          name={authorsControl.field.name}
          inputRef={authorsControl.field.ref}
          onBlur={authorsControl.field.onBlur}
          errorMessage={authorsControl.fieldState.error?.message}
          required
          authors={selectedAuthors}
          onChange={handleAuthorsChange}
        />
        {/* License selector */}
        <FormControl
          fullWidth
          variant="filled"
          required
          error={!!licenseControl.fieldState.error}>
          <InputLabel id="license-label">
            {formatMessage({
              id: 'ImportObservationsWizard.ContextStep.licenseLabel'
            })}
          </InputLabel>
          <Select
            labelId="license-label"
            value={licenseControl.field.value}
            name={licenseControl.field.name}
            inputRef={licenseControl.field.ref}
            onBlur={licenseControl.field.onBlur}
            aria-describedby={
              licenseControl.fieldState.error ? 'license-error' : undefined
            }
            label={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.licenseLabel'
            })}
            onChange={e => {
              licenseControl.field.onChange(e.target.value);
              handleFieldChange('licenseId', e.target.value);
            }}
            disabled={licensesLoading}
            renderValue={id => (
              <LicenseTag license={allowedLicenses.find(l => l.id === id)} />
            )}
            data-testid="license-select"
            MenuProps={{
              slotProps: {
                paper: { 'data-testid': 'license-menu' }
              }
            }}>
            {allowedLicenses.map(license => (
              <MenuItem key={license.id} value={license.id}>
                <LicenseTag license={license} />
              </MenuItem>
            ))}
          </Select>
          {licenseControl.fieldState.error && (
            <FormHelperText id="license-error">
              {licenseControl.fieldState.error.message}
            </FormHelperText>
          )}
          {licensesLoading && (
            <FormHelperText>
              {formatMessage({
                id: 'ImportObservationsWizard.ContextStep.loadingLicenses'
              })}
            </FormHelperText>
          )}
        </FormControl>
        <Box sx={rowSx}>
          {/* Sampling interval — with tooltip */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              minWidth: 0,
              gap: 0.5
            }}>
            <TextField
              variant="filled"
              label={formatMessage({
                id: 'ImportObservationsWizard.ContextStep.samplingIntervalLabel'
              })}
              type="number"
              value={localSamplingInterval}
              onChange={handleSamplingIntervalChange}
              fullWidth
              data-testid="sampling-interval-field"
              slotProps={{
                htmlInput: { min: 1 }
              }}
            />
            <Tooltip
              title={formatMessage({
                id: 'ImportObservationsWizard.ContextStep.samplingIntervalHelper'
              })}
              placement="right">
              <HelpOutlineOutlinedIcon fontSize="small" color="action" />
            </Tooltip>
          </Box>
          <FormControl variant="filled" fullWidth>
            <InputLabel id="data-quality-label">
              {formatMessage({
                id: 'ImportObservationsWizard.ContextStep.dataQuality'
              })}
            </InputLabel>
            <Select
              labelId="data-quality-label"
              value={context.dataQuality || 'raw'}
              label={formatMessage({
                id: 'ImportObservationsWizard.ContextStep.dataQuality'
              })}
              onChange={e => handleFieldChange('dataQuality', e.target.value)}
              data-testid="data-quality-select">
              {DATA_QUALITY_OPTIONS.map(q => (
                <MenuItem key={q} value={q}>
                  {formatMessage({
                    id: `ImportObservationsWizard.ContextStep.dataQuality.${q}`
                  })}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </Box>
    </Box>
  );
};

ContextStep.propTypes = {
  onNext: PropTypes.func.isRequired,
  initialCaveId: PropTypes.number,
  caveIdLocked: PropTypes.bool
};

export default ContextStep;
