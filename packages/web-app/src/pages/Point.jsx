import { useMemo, useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { useIntl } from 'react-intl';
import { useNavigate, useParams } from 'react-router-dom';
import { divIcon } from 'leaflet';

import PointDocuments from '@/components/appli/Point/PointDocuments';
import {
  getLocatedEntrances,
  getUndergroundLocation
} from '@/components/appli/Point/location';
import { getPointAssociation } from '@/components/appli/Point/association';
import Descriptions from '@/components/appli/Descriptions';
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
import InfoPanel from '@/components/common/InfoPanel';
import ResponsiveActions from '@/components/common/Layouts/ResponsiveActions';
import SectionStack from '@/components/common/Layouts/SectionStack';
import ScrollableContent from '@/components/common/Layouts/Fixed/ScrollableContent';
import Property from '@/components/common/Properties/Property';
import CoordinatesProperty from '@/components/common/Properties/CoordinatesProperty';
import Map from '@/components/common/Maps/MapMultipleMarkers';
import { EntranceDiscMarker } from '@/components/common/Maps/common/Markers/Components/LocalEntranceMarker';
import { PointMarker } from '@/components/common/Maps/common/Markers/Components/PointMarker';
import { makeIconTooltip } from '@/components/common/Maps/common/Markers/tooltipHelpers';
import { getDeletedEntityRedirectUrl } from '@/utils/deletedEntityRedirect';
import { entranceIcon, pointIcon } from '@/assets/icons';
import {
  useCave,
  useEntrance,
  useDeletePoint,
  useRestorePoint,
  usePoint,
  usePointPositions,
  usePermissions,
  useOnlineStatus
} from '@/hooks';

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
  const association = getPointAssociation(point, cave);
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
  const location = isUnderground
    ? undergroundLocation.coordinates
    : hasSurfaceLocation && point;
  const positions = useMemo(() => {
    if (!location) return [];
    const pointPosition = { ...point, ...location };
    if (!hasSurfaceLocation) return [pointPosition];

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
    relatedEntrances
  ]);
  const hasLocationSource = Boolean(
    point?.entrance?.id || point?.network?.id || legacyCaveId
  );
  const isLocationPending =
    isUnderground && hasLocationSource && locationQuery.isPending;
  const hasLocationError =
    isUnderground &&
    hasLocationSource &&
    (locationQuery.error || locationQuery.isPaused);
  const isLocationProtected = isUnderground && undergroundLocation.isSensitive;
  const canShowLocation = !isLocationProtected || permissions.isAdmin;
  const hasError = query.error || query.isPaused;
  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  const handleDelete = async destination => {
    await deleteMutation.mutateAsync({
      id: pointId,
      entityId: destination?.id,
      isPermanent: isDeletePermanent
    });
    if (isDeletePermanent) {
      navigate(
        getDeletedEntityRedirectUrl(DELETED_ENTITIES.point, destination?.id) ??
          '/ui/points',
        { replace: true }
      );
    }
  };

  const handleRestore = () => restoreMutation.mutate({ id: pointId });

  if (isDeleted && !canModerate) {
    return <Deleted entityType={DELETED_ENTITIES.point} entity={point} />;
  }

  let locationContent = (
    <Box
      sx={{
        flex: 1,
        display: 'grid',
        placeItems: 'center',
        bgcolor: 'secondary.veryLight',
        borderRadius: 1,
        p: 2
      }}>
      <Typography variant="body2" color="text.secondary">
        {formatMessage({ id: 'points.noKnownLocation' })}
      </Typography>
    </Box>
  );
  if (isLocationPending && !hasLocationError) {
    locationContent = (
      <Box sx={{ flex: 1, display: 'grid', placeItems: 'center' }}>
        <CircularProgress aria-label={formatMessage({ id: 'Loading ...' })} />
      </Box>
    );
  } else if (hasLocationError) {
    locationContent = (
      <FetchErrorState
        error={locationQuery.error}
        isPaused={locationQuery.isPaused}
        messageId="points.locationFetchError"
        onRetry={locationQuery.refetch}
      />
    );
  } else if (!canShowLocation) {
    locationContent = <SensitiveLocationPlaceholder />;
  } else if (location) {
    locationContent = (
      <Box data-testid="point-map" sx={{ flex: 1, display: 'flex' }}>
        <Map
          positions={positions}
          markerIcon={getPointMapIcon}
          tooltipContent={pointMapTooltip}
          style={{ minHeight: 300 }}
        />
      </Box>
    );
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
              <ScrollableContent
                collapsible={false}
                content={
                  <>
                    <Box
                      sx={{
                        display: 'flex',
                        flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: 'stretch',
                        gap: { xs: 1, sm: 2 }
                      }}>
                      <Box
                        data-testid="point-location"
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          minHeight: 300,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1
                        }}>
                        {isLocationProtected &&
                          permissions.isAdmin &&
                          !isLocationPending &&
                          !hasLocationError && (
                            <SensitiveCaveWarning
                              isLocked={undergroundLocation.isSensitiveLocked}
                            />
                          )}
                        {locationContent}
                      </Box>
                      <Box
                        data-testid="point-properties"
                        sx={{
                          flex: 1,
                          minWidth: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1
                        }}>
                        {hasSurfaceLocation && (
                          <InfoPanel title={formatMessage({ id: 'Location' })}>
                            <CoordinatesProperty
                              latitude={point.latitude}
                              longitude={point.longitude}
                            />
                            {point.country && (
                              <Property
                                label={formatMessage({ id: 'Country' })}
                                value={point.countryName ?? point.country}
                                icon={<CustomIcon type="country" />}
                              />
                            )}
                            {point.region && (
                              <Property
                                label={formatMessage({ id: 'Region' })}
                                value={point.region}
                                icon={<CustomIcon type="location" />}
                              />
                            )}
                            {point.county && (
                              <Property
                                label={formatMessage({ id: 'County' })}
                                value={point.county}
                                icon={<CustomIcon type="location" />}
                              />
                            )}
                            {point.city && (
                              <Property
                                label={formatMessage({ id: 'City' })}
                                value={point.city}
                                icon={<CustomIcon type="location" />}
                              />
                            )}
                          </InfoPanel>
                        )}
                        {(point.underground === true ||
                          association ||
                          (point.names?.length ?? 0) > 0 ||
                          hasPositionDocuments) && (
                          <InfoPanel
                            title={formatMessage({ id: 'Characteristics' })}>
                            {point.underground === true && (
                              <Property
                                value={formatMessage({
                                  id: 'points.underground'
                                })}
                                icon={<CustomIcon type="underground" />}
                                secondary
                              />
                            )}
                            {association && (
                              <Property
                                label={formatMessage({
                                  id:
                                    association.type === 'entrance'
                                      ? 'Entrance'
                                      : 'Network'
                                })}
                                value={
                                  association.name ?? String(association.id)
                                }
                                url={
                                  association.type === 'entrance'
                                    ? `/ui/entrances/${association.id}`
                                    : `/ui/caves/${association.id}`
                                }
                                icon={<CustomIcon type={association.type} />}
                              />
                            )}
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
                      </Box>
                    </Box>
                    <ContributionMetadata
                      createdBy={point.author}
                      createdAt={point.dateInscription}
                      updatedBy={point.reviewer}
                      updatedAt={point.dateReviewed}
                    />
                  </>
                }
              />
              {/* GrottoCenter/grottocenter-api#2103 embeds only the 20 most
                  relevant descriptions. Product accepts that limit because a
                  Point is not expected to exceed it. Do not add a client-side
                  "load more": descriptionCount may be higher, but the API
                  exposes no endpoint for retrieving the remaining records. */}
              <Descriptions
                descriptions={point.descriptions ?? []}
                entityType="point"
                entityId={point.id}
                isEditAllowed={!isDeleted}
              />
            </SectionStack>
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
          existingRedirectId={isDeleted ? point.redirectTo : null}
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
