import { useMemo, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { useIntl } from 'react-intl';
import { useNavigate, useParams } from 'react-router-dom';
import { divIcon } from 'leaflet';

import PointDocuments from '@/components/appli/Point/PointDocuments';
import PointObservations from '@/components/appli/Point/PointObservations';
import {
  getLocatedEntrances,
  getUndergroundLocation
} from '@/components/appli/Point/location';
import { getPointAssociation } from '@/components/appli/Point/association';
import SensitiveCaveWarning from '@/components/appli/Entry/SensitiveCaveWarning';
import SensitiveLocationPlaceholder from '@/components/appli/Entry/SensitiveLocationPlaceholder';
import CustomIcon from '@/components/common/CustomIcon';
import AppLink from '@/components/common/AppLink';
import ContributionMetadata from '@/components/common/Contribution/ContributionMetadata';
import {
  DeleteConfirmationDialog,
  Deleted,
  DeletedCard,
  DELETED_ENTITIES
} from '@/components/common/card/Deleted';
import PageContainer from '@/components/common/Layouts/PageContainer';
import PageHeader from '@/components/common/Layouts/PageHeader';
import EntityPageTabs from '@/components/common/Layouts/EntityPageTabs';
import FetchErrorState from '@/components/common/FetchErrorState';
import InfoPanel, {
  INFO_OVERVIEW_COLUMNS_SX,
  INFO_SECTION_DIVIDER_SX,
  WIDE_INFO_OVERVIEW
} from '@/components/common/InfoPanel';
import ResponsiveActions from '@/components/common/Layouts/ResponsiveActions';
import SectionStack from '@/components/common/Layouts/SectionStack';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import Property from '@/components/common/Properties/Property';
import CoordinatesProperty from '@/components/common/Properties/CoordinatesProperty';
import Map from '@/components/common/Maps/MapMultipleMarkers';
import OpenMapButton from '@/components/common/Maps/OpenMapButton';
import { EntranceDiscMarker } from '@/components/common/Maps/common/Markers/Components/LocalEntranceMarker';
import { PointMarker } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { makeIconTooltip } from '@/components/common/Maps/common/Markers/tooltipHelpers';
import { entranceIcon, pointIcon } from '@/assets/icons';
import {
  useCave,
  useEntrance,
  useDeletePoint,
  useRestorePoint,
  usePoint,
  usePointPositions,
  useAnchorScroll,
  usePermissions,
  useOnlineStatus
} from '@/hooks';

const DESCRIPTION_ANCHOR = 'description';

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

const Point = () => {
  const { pointId } = useParams();
  const navigate = useNavigate();
  const { formatMessage } = useIntl();
  const permissions = usePermissions();
  const isOnline = useOnlineStatus();
  const query = usePoint(pointId);
  const point = query.data;
  useAnchorScroll(point ? DESCRIPTION_ANCHOR : undefined);
  // TEMPORARY https://github.com/GrottoCenter/grottocenter-api/issues/1978:
  // DELETE legacyCaveId, `?? legacyCaveId` and its hasLocationSource branch.
  // The new API rejects caveId; use only entrance/network association objects.
  const legacyCaveId =
    point && !('entrance' in point || 'network' in point)
      ? point.caveId
      : undefined;
  const caveQuery = useCave(point?.network?.id ?? legacyCaveId);
  const entranceQuery = useEntrance(point?.entrance?.id);
  const cave = caveQuery.data;
  const association = useMemo(
    () => getPointAssociation(point, cave),
    [point, cave]
  );
  const locationQuery = point?.entrance ? entranceQuery : caveQuery;
  const deleteMutation = useDeletePoint();
  const restoreMutation = useRestorePoint();
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [isDeletePermanent, setDeletePermanent] = useState(false);
  const isDeleted = Boolean(point?.isDeleted);
  const canModerate = permissions.isModerator || permissions.isAdmin;
  const embeddedPositions = point?.positions ?? [];
  const hasPartialPositions =
    (point?.positionCount ?? 0) > embeddedPositions.length;
  const positionsQuery = usePointPositions(pointId, {
    enabled: hasPartialPositions && (!isDeleted || canModerate)
  });
  const documentPositions = hasPartialPositions
    ? (positionsQuery.data?.positions ?? embeddedPositions)
    : embeddedPositions;
  const hasPositionDocuments =
    documentPositions.length > 0 || hasPartialPositions;
  const relatedEntrances = useMemo(
    () =>
      point?.entrance
        ? [entranceQuery.data].filter(Boolean)
        : (cave?.entrances ?? []),
    [point?.entrance, entranceQuery.data, cave?.entrances]
  );
  const undergroundLocation = useMemo(
    () => getUndergroundLocation(relatedEntrances, permissions.isAdmin),
    [relatedEntrances, permissions.isAdmin]
  );
  const hasCoordinates =
    Number.isFinite(point?.latitude) && Number.isFinite(point?.longitude);
  const hasSurfaceLocation = point?.underground === false && hasCoordinates;
  const isUnderground = point?.underground === true;
  const associatedEntrance =
    association?.type === 'entrance' ? association : null;
  const usesAssociatedLocation =
    isUnderground || (!hasSurfaceLocation && Boolean(associatedEntrance));
  const location = usesAssociatedLocation
    ? undergroundLocation.coordinates
    : hasSurfaceLocation && point;
  const positions = useMemo(() => {
    if (!location) return [];
    const pointPosition = { ...point, ...location };
    if (!hasSurfaceLocation) {
      if (!associatedEntrance) return [pointPosition];
      return [
        {
          ...location,
          id: `entrance-${associatedEntrance.id}`,
          name: associatedEntrance.name ?? `#${associatedEntrance.id}`,
          isEntrance: true
        }
      ];
    }

    const entrances = getLocatedEntrances(relatedEntrances, permissions.isAdmin)
      .filter(entrance => entrance.id != null)
      .map(entrance => ({
        ...entrance,
        id: `entrance-${entrance.id}`,
        isEntrance: true,
        isAtPoint:
          entrance.latitude === pointPosition.latitude &&
          entrance.longitude === pointPosition.longitude,
        name: entrance.name ?? `#${entrance.id}`
      }));
    return [pointPosition, ...entrances];
  }, [
    hasSurfaceLocation,
    location,
    permissions.isAdmin,
    point,
    relatedEntrances,
    associatedEntrance
  ]);
  const hasLocationSource = Boolean(
    point?.entrance?.id || point?.network?.id || legacyCaveId
  );
  const isLocationPending =
    usesAssociatedLocation && hasLocationSource && locationQuery.isPending;
  const hasLocationError =
    usesAssociatedLocation &&
    hasLocationSource &&
    (locationQuery.error || locationQuery.isPaused);
  const isLocationProtected =
    usesAssociatedLocation && undergroundLocation.isSensitive;
  const canShowLocation = !isLocationProtected || permissions.isAdmin;
  const showMap =
    Boolean(location) &&
    canShowLocation &&
    !isLocationPending &&
    !hasLocationError;
  const showSensitiveWarning =
    isLocationProtected &&
    canShowLocation &&
    !isLocationPending &&
    !hasLocationError;
  const territory = [
    point?.city,
    point?.county,
    point?.region,
    point?.countryName || point?.country
  ]
    .filter(Boolean)
    .join(', ');
  const hasCharacteristics = Boolean(
    isUnderground || association || point?.names?.length || hasPositionDocuments
  );
  const hasError = query.error || query.isPaused;
  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  const handleDelete = async () => {
    await deleteMutation.mutateAsync({
      id: pointId,
      isPermanent: isDeletePermanent
    });
    if (isDeletePermanent) navigate('/ui/points', { replace: true });
  };

  const handleRestore = () => restoreMutation.mutate({ id: pointId });

  if (isDeleted && !canModerate) {
    return <Deleted entityType={DELETED_ENTITIES.point} entity={point} />;
  }

  const associationProperty = association && (
    <Property
      label={formatMessage({
        id: association.type === 'entrance' ? 'Entrance' : 'Network'
      })}
      value={association.name ?? String(association.id)}
      url={
        association.type === 'entrance'
          ? `/ui/entrances/${association.id}`
          : `/ui/caves/${association.id}`
      }
      icon={<CustomIcon type={association.type} />}
    />
  );

  let locationStatus = (
    <Typography variant="body2" color="text.secondary">
      {formatMessage({ id: 'points.noKnownLocation' })}
    </Typography>
  );
  if (isLocationPending && !hasLocationError) {
    locationStatus = (
      <CircularProgress
        size={24}
        aria-label={formatMessage({ id: 'Loading ...' })}
      />
    );
  } else if (hasLocationError) {
    locationStatus = (
      <FetchErrorState
        error={locationQuery.error}
        isPaused={locationQuery.isPaused}
        messageId="points.locationFetchError"
        onRetry={locationQuery.refetch}
      />
    );
  } else if (!canShowLocation) {
    locationStatus = <SensitiveLocationPlaceholder />;
  }

  return (
    <PageContainer>
      <PageHeader
        title={point?.label ?? (hasError ? '' : undefined)}
        icon={<CustomIcon type="point" />}
        actions={
          point ? (
            <ResponsiveActions
              loading={isActionLoading}
              loadingLabel={formatMessage({ id: 'Loading ...' })}
              items={[
                {
                  key: 'edit',
                  icon: <EditIcon />,
                  label: formatMessage({ id: 'Edit' }),
                  href: `/ui/points/${pointId}/edit`,
                  hidden: !permissions.isAuth || isDeleted,
                  disabled: !isOnline
                },
                {
                  key: 'delete',
                  icon: <DeleteIcon />,
                  label: formatMessage({ id: 'Delete' }),
                  onClick: () => {
                    setDeletePermanent(false);
                    setDeleteOpen(true);
                  },
                  destructive: true,
                  hidden: !permissions.isAuth || !canModerate || isDeleted,
                  disabled: !isOnline
                }
              ]}
            />
          ) : null
        }
      />
      <EntityPageTabs
        isLoading={query.isPending}
        error={query.error}
        isPaused={query.isPaused}
        onRetry={query.refetch}
        errorMessageId={
          query.error?.status === 404 ? 'points.notFound' : 'points.fetchError'
        }
        tabs={[
          {
            id: 'information'
          },
          ...(permissions.isAdmin
            ? [
                {
                  id: 'science',
                  count: point?.observationCount ?? point?.observations?.length
                }
              ]
            : []),
          {
            id: 'documents',
            count: point?.documents?.length,
            disabled:
              Boolean(point) &&
              !permissions.isAuth &&
              (point.documents?.length ?? 0) === 0
          }
        ]}
        panels={{
          information: point && (
            <SectionStack>
              {isDeleted && (
                <DeletedCard
                  entityType={DELETED_ENTITIES.point}
                  entity={point}
                  isLoading={isActionLoading}
                  error={restoreMutation.error}
                  onRestorePress={canModerate ? handleRestore : null}
                  onPermanentDeletePress={
                    permissions.isAdmin
                      ? () => {
                          setDeletePermanent(true);
                          setDeleteOpen(true);
                        }
                      : null
                  }
                />
              )}
              <ScrollableContent collapsible={false}>
                <Box
                  data-testid="point-properties"
                  sx={{ containerType: 'inline-size' }}>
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
                            latitude={location.latitude}
                            longitude={location.longitude}
                            entityType={
                              hasSurfaceLocation
                                ? 'point'
                                : associatedEntrance?.type
                            }
                            entityId={
                              hasSurfaceLocation
                                ? point.id
                                : associatedEntrance?.id
                            }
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
                        <SensitiveCaveWarning
                          isLocked={undergroundLocation.isSensitiveLocked}
                        />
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
                          {usesAssociatedLocation && (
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
                              positions={positions}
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
                    <Box
                      sx={{
                        display: 'grid',
                        gap: 1.5,
                        ...INFO_SECTION_DIVIDER_SX,
                        ...(showMap && {
                          [WIDE_INFO_OVERVIEW]: { borderTop: 0, pt: 0 }
                        })
                      }}>
                      {hasCharacteristics && (
                        <InfoPanel
                          framed={false}
                          title={formatMessage({ id: 'Characteristics' })}
                          titleVariant="h4"
                          testId="point-characteristics">
                          {isUnderground && (
                            <Property
                              value={formatMessage({
                                id: 'points.underground'
                              })}
                              icon={<CustomIcon type="underground" />}
                              secondary
                            />
                          )}
                          {associationProperty}
                          {(point.names?.length ?? 0) > 0 && (
                            <Property
                              label={formatMessage({ id: 'Names' })}
                              value={point.names
                                .map(name => name.name)
                                .filter(Boolean)
                                .join(', ')}
                            />
                          )}
                          {hasPositionDocuments && (
                            <Property
                              label={formatMessage({
                                id: 'points.appearsOn'
                              })}
                              icon={<CustomIcon type="bibliography" />}
                              value={
                                <Box
                                  data-testid="point-position-documents"
                                  sx={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 0.5
                                  }}>
                                  {documentPositions.map(position => (
                                    <AppLink
                                      key={position.documentId}
                                      to={`/ui/documents/${position.documentId}`}>
                                      {position.document?.title?.trim() ||
                                        String(position.documentId)}
                                    </AppLink>
                                  ))}
                                  {hasPartialPositions &&
                                    positionsQuery.isFetching && (
                                      <CircularProgress
                                        size={20}
                                        aria-label={formatMessage({
                                          id: 'Loading ...'
                                        })}
                                      />
                                    )}
                                  {hasPartialPositions &&
                                    (positionsQuery.error ||
                                      positionsQuery.isPaused) && (
                                      <FetchErrorState
                                        error={positionsQuery.error}
                                        isPaused={positionsQuery.isPaused}
                                        messageId="points.positionDocumentsFetchError"
                                        onRetry={positionsQuery.refetch}
                                      />
                                    )}
                                </Box>
                              }
                            />
                          )}
                        </InfoPanel>
                      )}
                      <Box
                        id={DESCRIPTION_ANCHOR}
                        sx={{
                          ...(hasCharacteristics && INFO_SECTION_DIVIDER_SX),
                          scrollMarginTop: theme =>
                            `calc(${theme.spacing(1)} + ${theme.appBarHeight}px)`
                        }}>
                        <InfoPanel
                          framed={false}
                          title={formatMessage({ id: 'Description' })}
                          titleVariant="h4">
                          <Typography
                            variant="body1"
                            sx={{
                              whiteSpace: 'pre-wrap',
                              overflowWrap: 'anywhere'
                            }}>
                            {point.description?.trim()
                              ? point.description
                              : formatMessage({
                                  id: 'descriptions.none.point'
                                })}
                          </Typography>
                        </InfoPanel>
                      </Box>
                    </Box>
                  </Box>
                </Box>
                <ContributionMetadata
                  createdBy={point.author}
                  createdAt={point.dateInscription}
                  updatedBy={point.reviewer}
                  updatedAt={point.dateReviewed}
                />
              </ScrollableContent>
            </SectionStack>
          ),
          science: permissions.isAdmin && point && (
            <PointObservations
              observations={point.observations}
              total={point.observationCount}
            />
          ),
          documents: point && (
            <PointDocuments
              key={point.id}
              pointId={point.id}
              documents={point.documents ?? []}
              isDeleted={isDeleted}
            />
          )
        }}
      />
      {!hasError && point && (
        <DeleteConfirmationDialog
          entityType={DELETED_ENTITIES.point}
          entityId={point.id}
          entityName={point.label}
          isOpen={isDeleteOpen}
          isLoading={deleteMutation.isPending}
          error={deleteMutation.error}
          isPermanent={isDeletePermanent}
          onClose={() => {
            setDeleteOpen(false);
            setDeletePermanent(false);
            deleteMutation.reset();
          }}
          onConfirmation={handleDelete}
        />
      )}
    </PageContainer>
  );
};

export default Point;
