import { Box, CircularProgress, Typography } from '@mui/material';
import { useIntl } from 'react-intl';
import { divIcon } from 'leaflet';

import SensitiveCaveWarning from '@/components/appli/Entry/SensitiveCaveWarning';
import SensitiveLocationPlaceholder from '@/components/appli/Entry/SensitiveLocationPlaceholder';
import CustomIcon from '@/components/common/CustomIcon';
import ContributionMetadata from '@/components/common/Contribution/ContributionMetadata';
import FetchErrorState from '@/components/common/FetchErrorState';
import InfoPanel, {
  INFO_OVERVIEW_COLUMNS_SX,
  WIDE_INFO_OVERVIEW
} from '@/components/common/InfoPanel';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import Property from '@/components/common/Properties/Property';
import CoordinatesProperty from '@/components/common/Properties/CoordinatesProperty';
import Map from '@/components/common/Maps/MapMultipleMarkers';
import OpenMapButton from '@/components/common/Maps/OpenMapButton';
import { EntranceDiscMarker } from '@/components/common/Maps/common/Markers/Components/LocalEntranceMarker';
import { PointMarker } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { makeIconTooltip } from '@/components/common/Maps/common/Markers/tooltipHelpers';
import { entranceIcon, pointIcon } from '@/assets/icons';
import pointType from '@/types/point.type';
import usePointLocation from './usePointLocation';
import PointCharacteristics from './PointCharacteristics';

// Keep both icons visible when the entrance and point share coordinates.
const coincidentEntranceMarker = divIcon({
  ...EntranceDiscMarker.options,
  iconAnchor: [-13, 25],
  tooltipAnchor: [24, -25]
});

const getPointMapIcon = position => {
  if (!position.isEntrance) return PointMarker;
  return position.isAtPoint ? coincidentEntranceMarker : EntranceDiscMarker;
};

const pointMapTooltip = position =>
  position.isEntrance
    ? makeIconTooltip(entranceIcon, position.name)
    : makeIconTooltip(pointIcon, position.label);

const PointOverview = ({ point }) => {
  const { formatMessage } = useIntl();
  const {
    association,
    map,
    hasSurfaceLocation,
    isPending,
    failedQuery,
    isProtected,
    showSensitiveWarning,
    isSensitiveLocked
  } = usePointLocation(point);
  const showMap = Boolean(map);
  const territory = [
    point.city,
    point.county,
    point.region,
    point.countryName || point.country
  ]
    .filter(Boolean)
    .join(', ');
  let locationStatus = (
    <Typography variant="body2" color="text.secondary">
      {formatMessage({ id: 'points.noKnownLocation' })}
    </Typography>
  );
  if (isPending) {
    locationStatus = (
      <CircularProgress
        size={24}
        aria-label={formatMessage({ id: 'Loading ...' })}
      />
    );
  } else if (failedQuery) {
    locationStatus = (
      <FetchErrorState
        error={failedQuery.error}
        isPaused={failedQuery.isPaused}
        messageId="points.locationFetchError"
        onRetry={failedQuery.refetch}
      />
    );
  } else if (isProtected) {
    locationStatus = <SensitiveLocationPlaceholder />;
  }

  return (
    <ScrollableContent collapsible={false}>
      <Box data-testid="point-properties" sx={{ containerType: 'inline-size' }}>
        <Box
          data-testid="point-overview"
          sx={{
            '--point-map-min-height': '248px',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            alignItems: 'start',
            rowGap: 1.5,
            overflowWrap: 'anywhere',
            [WIDE_INFO_OVERVIEW]: {
              '--point-map-min-height': '320px',
              ...(showMap && {
                ...INFO_OVERVIEW_COLUMNS_SX,
                columnGap: 3
              })
            }
          }}>
          <InfoPanel
            framed={false}
            title={formatMessage({ id: 'Location' })}
            titleRowAlignItems="flex-start"
            titleVariant="h4"
            testId="point-location"
            titleAction={
              showMap && (
                <OpenMapButton
                  latitude={map.latitude}
                  longitude={map.longitude}
                  entityType={map.entityType}
                  entityId={map.entityId}
                />
              )
            }>
            {hasSurfaceLocation && (
              <>
                <CoordinatesProperty
                  latitude={point.latitude}
                  longitude={point.longitude}
                />
                {territory && (
                  <Property
                    label={formatMessage({ id: 'Territory' })}
                    value={territory}
                    icon={<CustomIcon type="location" />}
                    secondary
                  />
                )}
              </>
            )}
            {showSensitiveWarning && (
              <SensitiveCaveWarning isLocked={isSensitiveLocked} />
            )}
            {!showMap && locationStatus}
            {showMap && (
              <Box
                component="figure"
                sx={{
                  m: 0,
                  minWidth: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.5
                }}>
                {map.isApproximate && (
                  <Typography
                    component="figcaption"
                    variant="body2"
                    color="text.secondary">
                    {formatMessage({
                      id: 'points.approximateLocation'
                    })}
                  </Typography>
                )}
                <Box data-testid="point-map">
                  <Map
                    positions={map.positions}
                    markerIcon={getPointMapIcon}
                    tooltipContent={pointMapTooltip}
                    sx={{
                      minHeight: 'var(--point-map-min-height)'
                    }}
                  />
                </Box>
              </Box>
            )}
          </InfoPanel>
          <PointCharacteristics
            point={point}
            association={association}
            showMap={showMap}
          />
        </Box>
      </Box>
      <ContributionMetadata
        createdBy={point.author}
        createdAt={point.dateInscription}
        updatedBy={point.reviewer}
        updatedAt={point.dateReviewed}
      />
    </ScrollableContent>
  );
};

PointOverview.propTypes = { point: pointType.isRequired };

export default PointOverview;
