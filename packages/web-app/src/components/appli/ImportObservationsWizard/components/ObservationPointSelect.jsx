import { createElement, useEffect, useRef, useState } from 'react';
import { useController } from 'react-hook-form';
import { useForkRef } from '@mui/material/utils';
import PropTypes from 'prop-types';
import { useDispatch, useSelector } from 'react-redux';
import { useIntl } from 'react-intl';
import { Alert, Autocomplete, Box, Button, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import AddIcon from '@mui/icons-material/Add';
import { SET_CONTEXT } from '@/actions/Observations/importWizard';
import AppLink from '@/components/common/AppLink';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import EntityId, { EntityNameWithId } from '@/components/common/EntityId';
import Map from '@/components/common/Maps/MapMultipleMarkers';
import { PointMarker } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { makeIconTooltip } from '@/components/common/Maps/common/Markers/tooltipHelpers';
import { pointIcon } from '@/assets/icons';
import { useCave, useDebounce, usePointSuggestions, usePoint } from '@/hooks';
import { isSurfaceMapPoint } from '@/utils/points';
import { TEXT_LENGTH_LIMITS } from '@/utils/textLengthLimits';

// Points carry their name in `label`, not in the `name` the map reads by default.
const pointTooltip = point => makeIconTooltip(pointIcon, point.label);

const pointTypeLabel = point => {
  if (point.underground === true) return 'points.underground';
  if (point.underground === false) return 'points.surface';
  return 'points.unclassified';
};

const ObservationPointSelect = ({ caveName, form: { control, setValue } }) => {
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();
  const { pointId, pointCaveId, legacyLabel, newPoint } = useSelector(
    state => state.importWizard.context
  );
  const [search, setSearch] = useState(legacyLabel);
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const changeRef = useRef(null);
  const { field, fieldState } = useController({
    control,
    name: 'pointId',
    rules: {
      required: formatMessage({
        id: 'ImportObservationsWizard.ContextStep.pointRequired'
      })
    }
  });
  const searchRef = useForkRef(inputRef, field.ref);
  const buttonRef = useForkRef(changeRef, field.ref);
  const shouldFocus = useRef(false);
  const query = useDebounce(search);
  const isTyping = query !== search;
  const results = usePointSuggestions({
    query,
    caveId: pointCaveId,
    enabled: open && !pointId && !isTyping
  });
  const detail = usePoint(pointId);
  const point = detail.data;
  const isValid = Boolean(
    point &&
    !point.isDeleted &&
    point.id === pointId &&
    !detail.isError &&
    (pointCaveId == null || point.caveId === pointCaveId)
  );
  const { data: cave } = useCave(isValid && !caveName ? point.caveId : null);

  useEffect(() => {
    // A name or an ID from a profile is insufficient until the live point matches.
    setValue('pointId', isValid ? pointId : null, {
      shouldValidate: isValid,
      shouldDirty: false,
      shouldTouch: false
    });
    if (pointId == null) return;
    const selectedPoint = isValid
      ? { id: point.id, label: point.label, caveId: point.caveId ?? null }
      : null;
    dispatch({ type: SET_CONTEXT, context: { selectedPoint } });
  }, [
    dispatch,
    setValue,
    pointId,
    isValid,
    point?.id,
    point?.label,
    point?.caveId
  ]);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    const target = pointId ? changeRef : inputRef;
    target.current?.focus();
  }, [pointId]);

  const select = id => {
    shouldFocus.current = true;
    // Change reopens the list even if the previous point is still being verified.
    setOpen(id == null);
    dispatch({
      type: SET_CONTEXT,
      context: { pointId: id, selectedPoint: null, legacyLabel: '' }
    });
  };

  const describe = item => {
    const association = item.network ?? item.entrance;
    const name =
      association?.name || caveName || cave?.name || cave?.entrances?.[0]?.name;
    const locationId = association?.name ? association.id : item.caveId;
    const region = [item.city, item.countryName].filter(Boolean).join(' · ');
    return (
      <Box sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
        <Box
          sx={{
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'baseline'
          }}>
          <Typography variant="subtitle2" component="span">
            {item.label}
          </Typography>
          <EntityId id={item.id} label={item.label} />
        </Box>
        <Typography variant="body2" color="text.secondary">
          {formatMessage({ id: pointTypeLabel(item) })}
          {(name || locationId != null) && (
            <>
              {' · '}
              <EntityNameWithId
                name={
                  name ||
                  formatMessage({
                    id: 'ImportObservationsWizard.ContextStep.caveLabel'
                  })
                }
                id={locationId}
              />
            </>
          )}
          {region && ` · ${region}`}
        </Typography>
      </Box>
    );
  };

  if (pointId)
    return (
      <>
        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
          {isValid && describe(point)}
          {!isValid &&
            (detail.isLoading ? (
              formatMessage({ id: 'Loading ...' })
            ) : (
              <Alert
                severity="error"
                action={
                  <Button onClick={() => detail.refetch()}>
                    {formatMessage({ id: 'Retry' })}
                  </Button>
                }>
                <EntityId id={pointId} /> ·{' '}
                {formatMessage({
                  id: 'ImportObservationsWizard.pointMismatch'
                })}
              </Alert>
            ))}
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              alignItems: 'center',
              flexWrap: 'wrap',
              mt: 1.5
            }}>
            <Button
              size="small"
              variant="outlined"
              ref={buttonRef}
              data-testid="change-point"
              onClick={() => select(null)}>
              {formatMessage({
                id: 'ImportObservationsWizard.ContextStep.changePoint'
              })}
            </Button>
            {isValid && (
              <Button
                size="small"
                variant="text"
                component={AppLink}
                to={`/ui/points/${pointId}`}
                openInNewTabDesktop
                endIcon={<OpenInNewIcon />}>
                {formatMessage({
                  id: 'ImportObservationsWizard.ContextStep.openPoint'
                })}
              </Button>
            )}
          </Box>
        </Box>
        {isValid && isSurfaceMapPoint(point) && (
          <Map
            positions={[point]}
            markerIcon={PointMarker}
            tooltipContent={pointTooltip}
            sx={{ height: '32dvh' }}
          />
        )}
      </>
    );

  const loading = isTyping || results.isLoading;
  const points =
    results.data?.pages
      .flatMap(page => page.points)
      .filter(
        item =>
          !item.isDeleted &&
          (pointCaveId == null || item.caveId === pointCaveId)
      ) ?? [];
  const canCreate =
    !loading &&
    !results.isError &&
    !points.length &&
    query.trim() &&
    query.trim().length <= TEXT_LENGTH_LIMITS.ENTITY_NAME &&
    !newPoint.label;
  const createLabel = formatMessage(
    { id: 'ImportObservationsWizard.ContextStep.createNamedPoint' },
    { name: query.trim() }
  );
  const loadMore = () => {
    if (results.hasNextPage && !results.isFetching && !results.isError)
      results.fetchNextPage();
  };
  const handleSelection = (_, option) => {
    if (!option) return;
    if (option.id != null) {
      select(option.id);
      return;
    }
    const caveId = newPoint.caveId ?? pointCaveId;
    const options = {
      shouldValidate: false,
      shouldDirty: true,
      shouldTouch: false
    };
    setValue('label', query.trim(), options);
    if (caveId)
      setValue(
        'cave',
        { id: caveId, name: caveName || String(caveId) },
        options
      );
    dispatch({
      type: SET_CONTEXT,
      context: {
        locationMode: 'newPoint',
        newPoint: {
          ...newPoint,
          label: query.trim(),
          caveId
        }
      }
    });
  };
  return (
    <>
      <Autocomplete
        openOnFocus={!fieldState.error}
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        value={null}
        inputValue={search}
        onInputChange={(_, value, reason) => {
          if (reason === 'input' || reason === 'clear') setSearch(value);
        }}
        clearOnBlur={false}
        options={loading ? [] : points}
        filterOptions={options =>
          canCreate ? [{ id: null, label: createLabel }] : options
        }
        getOptionKey={option => option.id ?? 'create'}
        getOptionLabel={option => option.label}
        onChange={handleSelection}
        onHighlightChange={(_, option, reason) => {
          if (
            reason === 'keyboard' &&
            option &&
            option.id === points.at(-1)?.id
          )
            loadMore();
        }}
        slotProps={{
          listbox: {
            onScroll: event => {
              const list = event.currentTarget;
              if (list.scrollTop + list.clientHeight >= list.scrollHeight - 1)
                loadMore();
            }
          }
        }}
        loading={loading}
        loadingText={formatMessage({ id: 'Loading ...' })}
        noOptionsText={formatMessage({
          id: results.isError ? 'points.fetchError' : 'No results'
        })}
        clearText={formatMessage({ id: 'Clear' })}
        openText={formatMessage({ id: 'fileSelector.open' })}
        closeText={formatMessage({ id: 'Close' })}
        renderOption={({ key, ...props }, item) =>
          createElement(
            'li',
            { ...props, key },
            item.id != null ? (
              describe(item)
            ) : (
              <Box sx={{ overflowWrap: 'anywhere' }}>
                <Typography variant="body2" color="text.secondary">
                  {formatMessage({ id: 'No results' })}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <AddIcon fontSize="small" />
                  {createLabel}
                </Box>
              </Box>
            )
          )
        }
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            inputRef={searchRef}
            name={field.name}
            onBlur={field.onBlur}
            errorMessage={fieldState.error?.message}
            required
            selectedIcon={<SearchIcon color="action" fontSize="small" />}
            label={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.existingPoint'
            })}
            loading={loading || results.isFetchingNextPage}
            testId="existing-point-search"
          />
        )}
      />
      {results.isError && !isTyping && (
        <Alert
          severity="error"
          action={
            <Button
              onClick={() => {
                if (results.isFetchNextPageError) results.fetchNextPage();
                else results.refetch();
                inputRef.current?.focus();
              }}>
              {formatMessage({ id: 'Retry' })}
            </Button>
          }>
          {formatMessage({ id: 'points.fetchError' })}
        </Alert>
      )}
    </>
  );
};

ObservationPointSelect.propTypes = {
  caveName: PropTypes.string,
  form: PropTypes.shape({
    control: PropTypes.shape({ register: PropTypes.func.isRequired })
      .isRequired,
    setValue: PropTypes.func.isRequired
  }).isRequired
};
export default ObservationPointSelect;
