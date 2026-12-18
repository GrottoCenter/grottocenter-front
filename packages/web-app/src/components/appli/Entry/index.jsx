import React, { lazy, Suspense, useCallback, useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams
} from 'react-router-dom';
import Skeleton from '@mui/material/Skeleton';
import { Box, Card, CircularProgress } from '@mui/material';
import { Download } from '@mui/icons-material';
import CheckIcon from '@mui/icons-material/Check';
import CreateIcon from '@mui/icons-material/Create';
import DeleteIcon from '@mui/icons-material/Delete';
import HistoryIcon from '@mui/icons-material/History';
import ManageHistoryIcon from '@mui/icons-material/ManageHistory';
import ShareIcon from '@mui/icons-material/Share';
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined';
import BiotechIcon from '@mui/icons-material/Biotech';
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined';
import PermMediaOutlinedIcon from '@mui/icons-material/PermMediaOutlined';
import { useExplored } from '@/hooks/useExplored';
import { usePostDeletion } from '@/hooks/usePostDeletion';
import MediaLightbox from '@/components/common/DocumentsList/MediaLightbox';
import PageBreadcrumbs, {
  BREADCRUMB_ROW_SX
} from '@/components/common/Layouts/PageBreadcrumbs';
import { getDocumentMedia } from '@/utils/mediaUtils';
import { getEntranceDocuments } from '@/utils/entranceDocuments';
import { getDocumentFiles, isTopographyImage } from '@/utils/topography';
import { DocumentTypes } from '@/utils/documentTypeHelpers';
import { useTopographyViewer } from '@/components/common/Maps/useTopographyViewer';
import { sortDocuments, DOCUMENT_SORT_ORDERS } from '@/utils/documentSort';
import EntranceExploredButton from './EntranceExploredButton';
import FeaturedImage from './FeaturedImage';
import AppLink from '../../common/AppLink';

import PageContainer from '../../common/Layouts/PageContainer';
import PageHeader from '../../common/Layouts/PageHeader';
import PageTabs from '../../common/Layouts/PageTabs';
import SectionStack from '../../common/Layouts/SectionStack';
import ResponsiveActions from '../../common/Layouts/ResponsiveActions';
import ScrollableContent from '../../common/Layouts/Fixed/ScrollableContent';
import CustomIcon from '../../common/CustomIcon';

import Properties from './Properties';
import GuidelinesGrouped from '../Guidelines/GuidelinesGrouped';
import Descriptions from '../Descriptions';
import Locations from './Locations';
import Riggings from './Riggings/Riggings';
import Comments from './Comments/index';
import Documents from './Documents';
import Histories from './Histories';
import Science from '../Science';
import {
  useDeleteEntrance,
  useRestoreEntrance,
  usePermissions,
  useUserProperties,
  useSharePage
} from '../../../hooks';
import useOpenLink from '../../../hooks/useOpenLink';
import SensitiveCaveWarning from './SensitiveCaveWarning';
import SensitiveLocationPlaceholder from './SensitiveLocationPlaceholder';
import ContributionMetadata from '../../common/Contribution/ContributionMetadata';
import FetchErrorState from '../../common/FetchErrorState';
import Map from '../../common/Maps/MapMultipleMarkers';
import { EntrancePropTypes } from '../../../types/entrance.type';
import {
  DeletedCard,
  DeleteConfirmationDialog,
  DELETED_ENTITIES
} from '../../common/card/Deleted';

const PdfExport = lazy(() => import('@/components/appli/PdfExport'));

export const Entry = ({
  isLoading,
  error,
  isPaused = false,
  onRetry = null,
  entrance,
  networkDescriptionsCount = 0,
  isPreview = false
}) => {
  const { formatMessage, locale } = useIntl();
  const navigate = useNavigate();
  const { key: navigationKey, state: navigationState } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const openLink = useOpenLink();
  const { entranceId: routeEntranceId } = useParams();
  const entranceId = routeEntranceId ?? entrance?.id;
  const { isAuth, isAdmin, isModerator } = usePermissions();
  const [isPdfExportOpen, setIsPdfExportOpen] = useState(false);
  const [hasOpenedPdfExport, setHasOpenedPdfExport] = useState(false);
  const handleShare = useSharePage();
  const deleteMutation = useDeleteEntrance();
  const restoreMutation = useRestoreEntrance();
  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] =
    useState(false);
  const [isDeleteConfirmationPermanent, setIsDeleteConfirmationPermanent] =
    useState(false);
  const { onDeleted } = usePostDeletion({
    entityType: DELETED_ENTITIES.entrance
  });
  const onDeletePress = async (entityId, isPermanent) => {
    await deleteMutation.mutateAsync({ id: entranceId, entityId, isPermanent });
    onDeleted(entityId, isPermanent);
  };
  const userId = useUserProperties()?.id ?? null;
  const mapPositions = useMemo(() => (entrance ? [entrance] : []), [entrance]);
  const canViewLocation = !entrance?.isSensitive || isAdmin;
  const canContribute =
    !!entrance && isAuth && !isPreview && !entrance.isDeleted;
  const canToggleExplored = canContribute && !!userId && !!entrance.cave?.id;
  const exploration = useExplored({
    entranceId: canToggleExplored ? entrance.id : null,
    userId: canToggleExplored ? userId : null
  });
  const commentFormRequest =
    canContribute &&
    searchParams.get('tab') === 'comments' &&
    navigationState?.openCommentFormFor === entrance.id
      ? navigationKey
      : null;
  const clearCommentFormRequest = useCallback(() => {
    setSearchParams(searchParams, {
      replace: true,
      preventScrollReset: true,
      state: { ...navigationState, openCommentFormFor: null }
    });
  }, [navigationState, searchParams, setSearchParams]);
  const openCommentForm = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', 'comments');
    setSearchParams(nextParams, {
      state: { ...navigationState, openCommentFormFor: entrance.id }
    });
  };
  const [gallery, setGallery] = useState(null);
  const { openTopography, topographyViewer } = useTopographyViewer();
  const documents = getEntranceDocuments(entrance);
  const [unavailableFeaturedImage, setUnavailableFeaturedImage] =
    useState(null);
  const featuredImageKey = entrance?.featuredFile
    ? `${entrance.id}-${entrance.featuredFile.id}-${entrance.featuredFile.completePath}`
    : null;
  const hasFeaturedImage =
    featuredImageKey !== null && unavailableFeaturedImage !== featuredImageKey;
  const handleMediaClick = React.useCallback((media, initialIndex) => {
    setGallery({ media, initialIndex });
  }, []);
  const handleFeaturedImageClick = () => {
    const topography = documents.find(
      document =>
        document.type === DocumentTypes.TOPOGRAPHIC_DRAWING &&
        getDocumentFiles(document).some(
          file => file.id === entrance.featuredFile.id
        )
    );
    if (topography) {
      const files = getDocumentFiles(topography);
      const file = files.find(item => item.id === entrance.featuredFile.id);
      if (isTopographyImage(file)) {
        openTopography(topography.title, files, file);
        return;
      }
    }
    const media = getDocumentMedia(
      sortDocuments(
        documents
          .filter(
            document => document.type !== DocumentTypes.TOPOGRAPHIC_DRAWING
          )
          .map(document => ({
            ...document,
            files: getDocumentFiles(document)
          })),
        DOCUMENT_SORT_ORDERS.TYPE,
        locale
      )
    );
    const index = media.findIndex(file => file.id === entrance.featuredFile.id);
    if (index < 0) media.unshift(entrance.featuredFile);
    handleMediaClick(media, Math.max(0, index));
  };
  const featuredImage = hasFeaturedImage ? (
    <FeaturedImage
      key={featuredImageKey}
      file={entrance.featuredFile}
      entranceName={entrance.name}
      onClick={handleFeaturedImageClick}
      onUnavailable={() => setUnavailableFeaturedImage(featuredImageKey)}
    />
  ) : null;

  const isActionLoading = deleteMutation.isPending || restoreMutation.isPending;

  let onDelete = null;
  if (!entrance?.isDeleted && isAuth && (isModerator || isAdmin)) {
    onDelete = () => {
      setIsDeleteConfirmationPermanent(false);
      setIsDeleteConfirmationOpen(true);
    };
  }

  const onRestorePress = () => {
    restoreMutation.mutate({ id: entranceId });
  };

  const canEdit = !isPreview && isAuth && entrance && !entrance.isDeleted;

  const isNetwork = entrance?.cave?.entrances?.length > 1;

  const snapshotUrl = entrance
    ? `/ui/entrances/${entrance.id}/snapshots?isNetwork=${isNetwork}`
    : null;

  const actions = entrance ? (
    <ResponsiveActions
      items={[
        {
          key: 'pdf',
          icon: <Download />,
          label: formatMessage({ id: 'pdf.download' }),
          onClick: () => {
            setHasOpenedPdfExport(true);
            setIsPdfExportOpen(true);
          }
        },
        {
          key: 'share',
          icon: <ShareIcon />,
          label: formatMessage({ id: 'Copy link' }),
          onClick: handleShare
        },
        {
          key: 'edit',
          icon: <CreateIcon />,
          label: formatMessage({ id: 'Edit properties' }),
          onClick: () => navigate(`/ui/entrances/${entrance.id}/edit`),
          hidden: !canEdit
        },
        {
          key: 'snapshot',
          icon: <HistoryIcon />,
          label: formatMessage({ id: 'History' }),
          onClick: () => openLink(snapshotUrl)
        },
        {
          key: 'snapshot-all',
          icon: <ManageHistoryIcon />,
          label: formatMessage({ id: 'Page history' }),
          onClick: () => openLink(`${snapshotUrl}&all=true`)
        },
        {
          key: 'delete',
          icon: <DeleteIcon />,
          label: formatMessage({ id: 'Delete' }),
          onClick: onDelete,
          hidden: !onDelete,
          destructive: true
        }
      ]}
    />
  ) : null;

  const breadcrumb = entrance ? (
    <PageBreadcrumbs>
      {entrance.country && (
        <AppLink
          to={`/ui/countries/${entrance.country}`}
          underline="hover"
          color="inherit"
          sx={BREADCRUMB_ROW_SX}>
          <CustomIcon type="country" size={16} />
          {entrance.country}
        </AppLink>
      )}
      {entrance.massifs?.length > 0 && (
        <Box sx={BREADCRUMB_ROW_SX}>
          {entrance.massifs.map((massif, index) => (
            <React.Fragment key={massif.id}>
              {index > 0 && <span>·</span>}
              <AppLink
                to={`/ui/massifs/${massif.id}`}
                underline="hover"
                color="inherit"
                sx={BREADCRUMB_ROW_SX}>
                <CustomIcon type="massif" size={16} />
                {massif.name}
              </AppLink>
            </React.Fragment>
          ))}
        </Box>
      )}
      {isNetwork && (
        <AppLink
          to={`/ui/caves/${entrance.cave.id}`}
          underline="hover"
          color="inherit"
          sx={BREADCRUMB_ROW_SX}>
          <CustomIcon type="network" size={16} />
          {entrance.cave.name}
        </AppLink>
      )}
    </PageBreadcrumbs>
  ) : null;

  const tabs = [
    {
      id: 'information',
      label: formatMessage({ id: 'Information' }),
      icon: <ExploreOutlinedIcon fontSize="small" />
    },
    {
      id: 'documents',
      label: formatMessage({ id: 'Documents' }),
      icon: <PermMediaOutlinedIcon fontSize="small" />,
      count: documents.length,
      disabled: !!entrance && !isAuth && documents.length === 0
    },
    // FIXME: 'science' tab is admin-only until the Science API is available.
    // Remove the isAdmin filter once the API is integrated.
    ...(isAdmin
      ? [
          {
            id: 'science',
            label: formatMessage({ id: 'Science' }),
            icon: <BiotechIcon fontSize="small" />
          }
        ]
      : []),
    {
      id: 'comments',
      label: formatMessage({ id: 'Comments' }),
      icon: <ChatOutlinedIcon fontSize="small" />,
      count: entrance?.comments?.length,
      disabled: !!entrance && !isAuth && entrance.comments.length === 0
    }
  ];

  const entranceTitle = entrance?.name ?? (isLoading ? undefined : '');
  const titleEnd = exploration.isExplored && entranceTitle?.match(/\S+\s*$/);

  return (
    <PageContainer>
      <div>
        <PageHeader
          title={
            titleEnd ? (
              <>
                {entranceTitle.slice(0, titleEnd.index)}
                <Box
                  component="span"
                  sx={{ display: 'inline-block', maxWidth: '100%' }}>
                  {titleEnd[0]}
                  <CheckIcon
                    titleAccess={formatMessage({ id: 'entrance.explored' })}
                    sx={{
                      marginInlineStart: 0.5,
                      verticalAlign: 'middle',
                      bgcolor: 'success.main',
                      color: 'success.contrastText',
                      borderRadius: '50%',
                      fontSize: '0.875rem'
                    }}
                  />
                </Box>
              </>
            ) : (
              entranceTitle
            )
          }
          icon={<CustomIcon type="entrance" />}
          subheader={breadcrumb}
          actions={isPreview ? null : actions}
        />

        <PageTabs tabs={isPreview ? [] : tabs}>
          {/* Tab Information */}
          <div>
            {isLoading && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <Skeleton height={300} />
                  <Skeleton height={80} />
                  <Skeleton height={100} />
                  <Skeleton height={150} />
                  <Skeleton height={100} />
                </Card>
              </SectionStack>
            )}
            {(error || isPaused) && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <FetchErrorState
                    error={error}
                    isPaused={isPaused}
                    onRetry={onRetry}
                    messageId="Error, the entrance data you are looking for is not available."
                  />
                </Card>
              </SectionStack>
            )}
            {entrance && (
              <SectionStack>
                {entrance.isDeleted && (
                  <DeletedCard
                    entityType={DELETED_ENTITIES.entrance}
                    entity={entrance}
                    isLoading={isActionLoading}
                    error={restoreMutation.error}
                    onRestorePress={
                      !isPreview && isAuth && (isAdmin || isModerator)
                        ? onRestorePress
                        : null
                    }
                    onPermanentDeletePress={
                      !isPreview && isAuth && isAdmin
                        ? () => {
                            setIsDeleteConfirmationPermanent(true);
                            setIsDeleteConfirmationOpen(true);
                          }
                        : null
                    }
                  />
                )}
                <DeleteConfirmationDialog
                  entityType={DELETED_ENTITIES.entrance}
                  entityId={entrance.id}
                  entityName={entrance.name}
                  existingRedirectId={
                    entrance.isDeleted ? entrance.redirectTo : null
                  }
                  isOpen={isDeleteConfirmationOpen}
                  isLoading={isActionLoading}
                  error={deleteMutation.error}
                  isPermanent={isDeleteConfirmationPermanent}
                  onClose={() => {
                    setIsDeleteConfirmationOpen(false);
                    deleteMutation.reset();
                  }}
                  onConfirmation={entity =>
                    onDeletePress(entity?.id, isDeleteConfirmationPermanent)
                  }
                />
                <ScrollableContent
                  content={
                    <>
                      <Properties
                        entrance={entrance}
                        dataQuality={entrance.dataQuality}
                        onComment={canContribute ? openCommentForm : undefined}
                        canAddImage={canContribute}
                        canViewLocation={canViewLocation}
                        exploredAction={
                          canToggleExplored ? (
                            <EntranceExploredButton
                              key={`${userId}-${entrance.id}`}
                              entranceId={entrance.id}
                              userId={userId}
                              exploration={exploration}
                            />
                          ) : null
                        }
                        featuredImage={featuredImage}
                        map={
                          !canViewLocation ? (
                            <SensitiveLocationPlaceholder />
                          ) : (
                            <>
                              {entrance.isSensitive && (
                                <SensitiveCaveWarning
                                  isLocked={!!entrance.isSensitiveLocked}
                                />
                              )}
                              <Map
                                positions={mapPositions}
                                sx={{
                                  minHeight: 'var(--entrance-map-min-height)'
                                }}
                              />
                            </>
                          )
                        }
                      />
                      <ContributionMetadata
                        createdBy={entrance.author}
                        createdAt={entrance.dateInscription}
                        updatedBy={entrance.reviewer}
                        updatedAt={entrance.dateReviewed}
                        language={entrance.language}
                      />
                    </>
                  }
                />

                <Locations
                  locations={entrance.locations}
                  entranceId={entrance.id}
                  isSensitive={entrance.isSensitive}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                />
                {entrance.guidelines && (
                  <GuidelinesGrouped guidelines={entrance.guidelines} />
                )}
                <Descriptions
                  descriptions={entrance.descriptions}
                  entityType="entrance"
                  entityId={entrance.id}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                  networkId={isNetwork ? entrance.cave.id : undefined}
                  networkName={isNetwork ? entrance.cave.name : undefined}
                  networkDescriptionsCount={networkDescriptionsCount}
                />
                <Riggings
                  riggings={entrance.riggings}
                  entranceId={entrance.id}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                />
                <Histories
                  histories={entrance.histories ?? []}
                  entranceId={entrance.id}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                />
              </SectionStack>
            )}
          </div>
          {/* Tab 1 — Documents */}
          <div>
            {isLoading && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <Skeleton height={40} width="100%" />
                  <Skeleton height={60} />
                  <Skeleton height={60} />
                  <Skeleton height={60} />
                </Card>
              </SectionStack>
            )}
            {entrance && (
              <SectionStack>
                <Documents
                  documents={documents}
                  entranceId={entrance.id}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                  onMediaClick={handleMediaClick}
                  onExplore={openTopography}
                />
              </SectionStack>
            )}
          </div>

          {/* FIXME: Science panel is admin-only until the Science API is available. */}
          {/* WARNING: this must stay in sync with the 'science' entry in the tabs array above.
            PageTabs matches children to tabs by position. React.Children.toArray strips `false`,
            so `{isAdmin && <Science />}` works — but returning null or wrapping in a div would
            silently shift all subsequent tab panels. */}
          {!isPreview && isAdmin && entrance?.cave?.id && (
            <SectionStack>
              <Science caveId={entrance.cave.id} />
            </SectionStack>
          )}

          {/* Tab 3 — Comments */}
          <div>
            {isLoading && (
              <SectionStack>
                <Card sx={{ p: 2 }}>
                  <Skeleton height={40} width="100%" />
                  <Skeleton height={80} />
                  <Skeleton height={80} />
                </Card>
              </SectionStack>
            )}
            {entrance && (
              <SectionStack>
                <Comments
                  key={entrance.id}
                  comments={entrance.comments}
                  entranceId={entrance.id}
                  isEditAllowed={!isPreview && !entrance.isDeleted}
                  openFormRequest={commentFormRequest}
                  onFormRequestHandled={clearCommentFormRequest}
                />
              </SectionStack>
            )}
          </div>
        </PageTabs>
        {gallery && (
          <MediaLightbox
            open
            media={gallery.media}
            initialIndex={gallery.initialIndex}
            onExplore={file => openTopography(file.documentTitle, [file], file)}
            onClose={() => setGallery(null)}
          />
        )}
        {topographyViewer}
        {hasOpenedPdfExport && entrance && (
          <Suspense
            fallback={
              <CircularProgress
                aria-label={formatMessage({ id: 'Loading ...' })}
              />
            }>
            <PdfExport
              key={`${entrance.id}-${userId}-${isAdmin}`}
              entity={entrance}
              entityType="entrance"
              isAdmin={isAdmin}
              open={isPdfExportOpen}
              onClose={() => setIsPdfExportOpen(false)}
            />
          </Suspense>
        )}
      </div>
    </PageContainer>
  );
};

Entry.propTypes = {
  isLoading: PropTypes.bool.isRequired,
  error: PropTypes.shape({}),
  isPaused: PropTypes.bool,
  onRetry: PropTypes.func,
  entrance: EntrancePropTypes,
  networkDescriptionsCount: PropTypes.number,
  isPreview: PropTypes.bool
};

export default Entry;
