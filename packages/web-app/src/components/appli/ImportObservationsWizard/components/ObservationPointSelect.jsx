import { useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import { Autocomplete, Box, Typography } from '@mui/material';
import EntityAutocompleteInput from '@/components/common/AutoCompleteSearch/EntityAutocompleteInput';
import Map from '@/components/common/Maps/MapMultipleMarkers';
import { PointMarker } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { useDebounce, useObservationPoints, usePoint } from '@/hooks';
import { isSurfaceMapPoint } from '@/utils/points';

const pointLabel = point => `${point.label} (#${point.id})`;

const ObservationPointSelect = ({ caveId, disabled, id, label, onChange }) => {
  const { formatMessage } = useIntl();
  const [search, setSearch] = useState('');
  const selection = useMemo(() => (id ? { id, label } : null), [id, label]);
  const query = useDebounce(search);
  const isTyping = query !== search;
  const {
    data = [],
    isLoading,
    isError
  } = useObservationPoints({
    query,
    caveId,
    enabled: !disabled && !isTyping
  });
  const { data: point } = usePoint(id);
  const isSelected =
    point && point.id === id && point.caveId === caveId && !point.isDeleted;

  return (
    <>
      <Autocomplete
        sx={{ maxWidth: 480 }}
        size="small"
        disabled={disabled}
        options={isTyping ? [] : data}
        filterOptions={options => options}
        getOptionLabel={pointLabel}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        value={selection}
        onChange={(_, value) => onChange(value)}
        onInputChange={(_, value, reason) =>
          setSearch(reason === 'input' ? value : '')
        }
        loading={isLoading || isTyping}
        loadingText={formatMessage({ id: 'Loading...' })}
        noOptionsText={formatMessage({
          id: isError ? 'points.fetchError' : 'No results'
        })}
        renderInput={params => (
          <EntityAutocompleteInput
            params={params}
            testId="existing-point-search"
            label={formatMessage({
              id: 'ImportObservationsWizard.ContextStep.pointLabel'
            })}
            loading={isLoading}
            hasError={isError}
            required
          />
        )}
      />
      {isSelected && (
        <Box>
          <Typography variant="body2">
            {[point.city, point.countryName].filter(Boolean).join(', ')}
          </Typography>
          {isSurfaceMapPoint(point) && (
            <Map
              positions={[point]}
              markerIcon={PointMarker}
              sx={{ height: '35dvh' }}
            />
          )}
        </Box>
      )}
    </>
  );
};

ObservationPointSelect.propTypes = {
  caveId: PropTypes.number,
  disabled: PropTypes.bool.isRequired,
  id: PropTypes.number,
  label: PropTypes.string,
  onChange: PropTypes.func.isRequired
};

export default ObservationPointSelect;
